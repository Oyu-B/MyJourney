import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import { createServer as createHttpServer } from 'node:http'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.join(root, 'data')
const dataFile = path.join(dataDir, 'payments.json')
const gatewayUrl = (process.env.BOTXON_GATEWAY_URL || 'https://botxon.chat').replace(/\/+$/, '')
const allowedAmounts = new Set([1000, 5000, 10000, 20000])
const maxRequestBytes = 16 * 1024
let store = { orders: [] }
let writeQueue = Promise.resolve()
const createLimits = new Map()
const verificationInFlight = new Set()

try {
  const saved = JSON.parse(await readFile(dataFile, 'utf8'))
  if (Array.isArray(saved.orders)) store = saved
} catch (error) {
  if (error.code !== 'ENOENT') console.error('Could not read payment store:', error.message)
}

async function persistStore() {
  const snapshot = JSON.stringify(store, null, 2)
  writeQueue = writeQueue.catch(() => {}).then(async () => {
    await mkdir(dataDir, { recursive: true })
    const temporaryFile = `${dataFile}.${randomUUID()}.tmp`
    await writeFile(temporaryFile, snapshot, { mode: 0o600 })
    await rename(temporaryFile, dataFile)
  })
  return writeQueue
}

function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  response.end(JSON.stringify(body))
}

async function readJson(request) {
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > maxRequestBytes) throw Object.assign(new Error('Request too large'), { status: 413 })
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw Object.assign(new Error('Invalid JSON'), { status: 400 })
  }
}

async function readRaw(request) {
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > maxRequestBytes) throw Object.assign(new Error('Request too large'), { status: 413 })
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

function gatewayKeyConfigured() {
  return Boolean(process.env.BOTXON_GATEWAY_KEY)
}

function webhookConfigured() {
  return Boolean(process.env.BOTXON_WEBHOOK_SECRET)
}

async function callGateway(route, options = {}) {
  const { timeout, ...requestOptions } = options
  const response = await fetch(`${gatewayUrl}${route}`, {
    ...requestOptions,
    headers: {
      Authorization: `Bearer ${process.env.BOTXON_GATEWAY_KEY}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
    signal: AbortSignal.timeout(timeout || 12000),
  })
  const text = await response.text()
  let body
  try { body = text ? JSON.parse(text) : {} } catch { body = {} }
  if (!response.ok) throw Object.assign(new Error('Gateway request failed'), { gatewayStatus: response.status })
  return body
}

function publicSupporters() {
  return store.orders
    .filter((order) => order.status === 'paid')
    .sort((a, b) => (b.paidAt || '').localeCompare(a.paidAt || ''))
    .map(({ orderRef, customerName, message, amount, paidAt }) => ({
      id: orderRef,
      name: customerName,
      message,
      amount,
      paidAt,
    }))
}

function findOrder(orderRef) {
  return store.orders.find((order) => order.orderRef === orderRef)
}

async function verifyAndStorePaid(order, result) {
  if (result.status === 'pending') return false
  if (result.status === 'failed') {
    order.status = 'failed'
    await persistStore()
    return false
  }
  if (result.status !== 'paid') return false
  if (Number(result.amount) !== order.amount) throw new Error('Invoice amount mismatch')
  if (result.orderRef && result.orderRef !== order.orderRef) throw new Error('Invoice order reference mismatch')

  order.status = 'paid'
  order.paidAt = result.paidAt || new Date().toISOString()
  await persistStore()
  return true
}

async function verifyWithGateway(order) {
  if (!order.invoiceId || !gatewayKeyConfigured()) return order.status
  if (verificationInFlight.has(order.orderRef)) return order.status
  verificationInFlight.add(order.orderRef)
  try {
    const result = await callGateway(`/api/gateway/v1/invoices/${encodeURIComponent(order.invoiceId)}`, { timeout: 9000 })
    await verifyAndStorePaid(order, result)
    return order.status
  } finally {
    verificationInFlight.delete(order.orderRef)
  }
}

function allowInvoiceCreation(request) {
  const now = Date.now()
  const address = request.socket.remoteAddress || 'unknown'
  const recent = (createLimits.get(address) || []).filter((time) => now - time < 60_000)
  if (recent.length >= 10) return false
  recent.push(now)
  createLimits.set(address, recent)
  return true
}

async function handleApi(request, response, url) {
  if (request.method === 'GET' && url.pathname === '/api/health') {
    return sendJson(response, 200, {
      ok: true,
      gatewayKeyConfigured: gatewayKeyConfigured(),
      webhookConfigured: webhookConfigured(),
    })
  }

  if (request.method === 'GET' && url.pathname === '/api/supporters') {
    const supporters = publicSupporters()
    const total = supporters.reduce((sum, item) => sum + item.amount, 0)
    return sendJson(response, 200, { supporters, total })
  }

  if (request.method === 'POST' && url.pathname === '/api/support/invoices') {
    console.info('[QPay] Invoice request received.')
    if (!allowInvoiceCreation(request)) return sendJson(response, 429, { error: 'Түр хүлээгээд дахин оролдоно уу.' })
    if (!gatewayKeyConfigured()) return sendJson(response, 503, { error: 'QPay API key серверт тохируулаагүй байна.' })
    if (!request.headers['content-type']?.toLowerCase().includes('application/json')) {
      return sendJson(response, 415, { error: 'JSON хүсэлт шаардлагатай.' })
    }

    const input = await readJson(request)
    const amount = Number(input.amount)
    const customerName = typeof input.customerName === 'string' ? input.customerName.trim() : ''
    const message = typeof input.message === 'string' ? input.message.trim() : ''
    if (!allowedAmounts.has(amount)) return sendJson(response, 400, { error: 'Дэмжлэгийн дүнгээс сонгоно уу.' })
    if (!customerName || customerName.length > 100) return sendJson(response, 400, { error: 'Нэр 1–100 тэмдэгт байх шаардлагатай.' })
    if (message.length > 240) return sendJson(response, 400, { error: 'Сэтгэгдэл 240 тэмдэгтээс богино байна.' })

    const orderRef = `coffee-${randomUUID()}`
    const order = {
      orderRef,
      amount,
      customerName,
      message,
      status: 'creating',
      createdAt: new Date().toISOString(),
    }
    store.orders.push(order)
    await persistStore()

    try {
      const invoice = await callGateway('/api/gateway/v1/invoices', {
        method: 'POST',
        body: JSON.stringify({ amount, description: 'Coffee support', orderRef, customerName }),
        timeout: 15000,
      })
      console.info('[QPay] Gateway invoice response received.')
      const urls = Array.isArray(invoice.urls) ? invoice.urls : []
      const hasPaymentOption = invoice.qrText || invoice.qrImage || invoice.shortUrl || urls.some((item) => item?.link)
      if (!invoice.id || (invoice.orderRef && invoice.orderRef !== orderRef) || Number(invoice.amount) !== amount || !hasPaymentOption) {
        throw new Error('Invalid invoice response')
      }
      order.invoiceId = invoice.id
      order.status = 'pending'
      await persistStore()
      return sendJson(response, 201, {
        orderRef,
        invoiceId: invoice.id,
        qrText: invoice.qrText || null,
        qrImage: invoice.qrImage || null,
        shortUrl: invoice.shortUrl || null,
        urls,
        amount,
      })
    } catch (error) {
      order.status = 'failed'
      await persistStore()
      const timedOut = error.name === 'TimeoutError' || error.name === 'AbortError'
      console.error('[QPay] Invoice creation failed:', error.gatewayStatus ? `HTTP ${error.gatewayStatus}` : timedOut ? 'timeout' : error.name || 'unknown error')
      const message = error.gatewayStatus === 401
        ? 'Botxon API key хүчингүй байна. Серверийн .env тохиргоог шалгана уу.'
        : timedOut
          ? 'Botxon хариу өгөх хугацаа дууслаа. Түр хүлээгээд дахин оролдоно уу.'
          : 'QPay нэхэмжлэл үүссэнгүй. Түр хүлээгээд дахин оролдоно уу.'
      return sendJson(response, timedOut ? 504 : 502, { error: message })
    }
  }

  const statusMatch = url.pathname.match(/^\/api\/support\/([\w-]+)$/)
  if (request.method === 'GET' && statusMatch) {
    const order = findOrder(statusMatch[1])
    if (!order) return sendJson(response, 404, { error: 'Нэхэмжлэл олдсонгүй.' })
    if (order.status === 'pending') {
      if (!gatewayKeyConfigured()) return sendJson(response, 503, { error: 'QPay API key серверт тохируулаагүй байна.' })
      try {
        await verifyWithGateway(order)
      } catch (error) {
        if (error.message.includes('mismatch')) return sendJson(response, 409, { error: 'Төлбөрийн дүн баталгаажсангүй.' })
        return sendJson(response, 502, { error: 'Төлбөрийн төлөв шалгаж чадсангүй.' })
      }
    }
    return sendJson(response, 200, { orderRef: order.orderRef, status: order.status, amount: order.amount, paidAt: order.paidAt || null })
  }

  if (request.method === 'POST' && url.pathname === '/api/botxon/webhook') {
    if (!webhookConfigured()) return sendJson(response, 503, { error: 'Webhook secret тохируулаагүй байна.' })
    const rawBody = await readRaw(request)
    const received = request.headers['x-botxon-signature'] || ''
    const expected = `sha256=${createHmac('sha256', process.env.BOTXON_WEBHOOK_SECRET).update(rawBody).digest('hex')}`
    const receivedBytes = Buffer.from(received)
    const expectedBytes = Buffer.from(expected)
    if (receivedBytes.length !== expectedBytes.length || !timingSafeEqual(receivedBytes, expectedBytes)) {
      return sendJson(response, 401, { error: 'Webhook signature буруу байна.' })
    }

    let event
    try { event = JSON.parse(rawBody.toString('utf8')) } catch { return sendJson(response, 400, { error: 'Webhook JSON буруу байна.' }) }
    if (event.event === 'invoice.paid') {
      const order = store.orders.find((item) => item.invoiceId === event.invoiceId && item.orderRef === event.orderRef)
      if (order && Number(event.amount) === order.amount && order.status === 'pending') {
        order.webhookReceivedAt = new Date().toISOString()
        await persistStore()
        // Webhook is only a signal; polling Botxon remains the payment source of truth.
        void verifyWithGateway(order).catch((error) => console.error('Webhook payment verification deferred:', error.message))
      }
    }
    return sendJson(response, 200, { ok: true })
  }

  return sendJson(response, 404, { error: 'API route олдсонгүй.' })
}

const production = process.env.NODE_ENV === 'production' || process.argv.includes('--production')
let vite
if (!production) {
  const { createServer } = await import('vite')
  vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' })
}

const mimeTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon' }
const distDir = path.join(root, 'dist')
const server = createHttpServer(async (request, response) => {
  try {
    const url = new URL(request.url || '/', 'http://localhost')
    if (url.pathname.startsWith('/api/')) return await handleApi(request, response, url)
    if (vite) return vite.middlewares(request, response, () => sendJson(response, 404, { error: 'Not found' }))

    const decoded = decodeURIComponent(url.pathname)
    const filePath = path.resolve(distDir, `.${decoded}`)
    if (filePath !== distDir && !filePath.startsWith(`${distDir}${path.sep}`)) return sendJson(response, 400, { error: 'Invalid path' })
    let target = filePath
    try { await readFile(target) } catch { target = path.join(distDir, 'index.html') }
    const content = await readFile(target)
    response.writeHead(200, { 'Content-Type': mimeTypes[path.extname(target)] || 'application/octet-stream', 'Cache-Control': target.endsWith('index.html') ? 'no-cache' : 'public, max-age=31536000, immutable' })
    response.end(content)
  } catch (error) {
    console.error('Request failed:', error.message)
    if (!response.headersSent) sendJson(response, error.status || 500, { error: error.status ? error.message : 'Серверийн алдаа гарлаа.' })
    else response.end()
  }
})

const port = Number(process.env.PORT || 5173)
let sweepIndex = 0
let sweepRunning = false
const reconciliationTimer = setInterval(async () => {
  if (!gatewayKeyConfigured() || sweepRunning) return
  const pending = store.orders.filter((order) => order.status === 'pending' && order.invoiceId)
  if (!pending.length) return
  const order = pending[sweepIndex % pending.length]
  sweepIndex += 1
  sweepRunning = true
  try {
    await verifyWithGateway(order)
  } catch (error) {
    console.error('Payment reconciliation deferred:', error.message)
  } finally {
    sweepRunning = false
  }
}, 20_000)
reconciliationTimer.unref()

server.listen(port, '0.0.0.0', () => console.log(`MyJourney ${production ? 'server' : 'dev server'} listening on port ${port}`))
server.on('close', () => {
  clearInterval(reconciliationTimer)
  vite?.close()
})
