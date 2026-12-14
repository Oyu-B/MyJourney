import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import './App.css'

const journeyStages = [
  { id: 'stage-1', name: 'HTML + CSS', example: '<main>\n  <section class="hero">\n    <h1>Миний аялал</h1>\n  </section>\n</main>', details: 'Семантик HTML, CSS layout болон утасны дэлгэцэд зохицох загварыг сурсан.', items: ['header · main · footer', 'Flexbox · Grid', 'Responsive design'], takeaway: 'Хуудасны суурь бүтцийг өөрөө хийж чадна.' },
  { id: 'stage-2', name: 'JavaScript', example: 'const total = cart.reduce(\n  (sum, item) => sum + item.price,\n  0\n)', details: 'Event, массив, функц ашиглан form болон cart-ын үйлдлийг удирдаж сурсан.', items: ['event handling', 'array methods', 'async · await'], takeaway: 'Статик хуудсыг ажилладаг болгоно.' },
  { id: 'stage-3', name: 'React', example: 'const [cart, setCart] =\n  useState([])\n\nconst count = cart.length', details: 'Props, state болон custom hook ашиглан дэлгэцийн төлөвийг удирдаж сурсан.', items: ['components · props', 'useState · useEffect', 'custom hooks'], takeaway: 'UI-г жижиг хэсгээр зохион байгуулна.' },
  { id: 'stage-6', name: 'Өгөгдлийн сан ба SQL', example: 'SELECT id, name\nFROM users\nWHERE active = 1;', details: 'Хүснэгт, түлхүүр болон SQL query-гаар өгөгдлийг зохион байгуулж сурсан.', items: ['tables · keys', 'SELECT · WHERE', 'INSERT · JOIN'], takeaway: 'Өгөгдөлтэй тогтвортой ажиллана.' },
  { id: 'stage-7', name: 'Сервер тал', example: 'POST /api/orders\nContent-Type: application/json\n\n{ "items": cart }', details: 'API endpoint үүсгэж, JSON хүсэлт хүлээн авах болон зөв хариу буцаахыг сурсан.', items: ['HTTP · REST API', 'POST · JSON', 'status codes'], takeaway: 'Client ба database-ийн дунд логик ажиллуулна.' },
  { id: 'stage-8', name: 'Нэвтрэлт ба аюулгүй байдал', example: 'const valid =\n  timingSafeEqual(\n    received, expected\n  )', details: 'Нууц үг шалгах, token баталгаажуулах болон өгөгдөл алдагдахаас сэргийлэхийг судалсан.', items: ['authentication', 'password hashing', 'input validation'], takeaway: 'Эрх болон нууц мэдээллийг хамгаална.' },
  { id: 'stage-12', name: 'TypeScript', example: 'type Order = {\n  id: string\n  amount: number\n}', details: 'Type болон interface ашиглан функц, component-д ирэх өгөгдлийг тодорхойлж сурсан.', items: ['types · interfaces', 'typed props', 'compile-time checks'], takeaway: 'Кодоо унших, засахад найдвартай болгоно.' },
  { id: 'stage-13', name: 'Төгсгөлийн төсөл', example: 'async function checkout() {\n  const order =\n    await saveOrder(cart)\n  return order.id\n}', details: 'UI, өгөгдөл, API, шалгалтыг холбож хэрэглэгчид ашиглаж болох сайт бүтээх.', items: ['plan · build', 'connect · refine', 'present'], takeaway: 'Санааг ажилладаг бүтээгдэхүүн болгоно.' },
]

const plans = [
  { number: '01', title: 'Router ба олон хуудас', text: 'React Router ашиглаж, жижиг төслөө хэд хэдэн холбоостой хуудастай болгох.' },
  { number: '02', title: 'Backend ба жинхэнэ өгөгдөл', text: 'API-тай холбож, мэдээллийг сервер болон өгөгдлийн санд хадгалж үзэх.' },
  { number: '03', title: 'Байршуулалт ба хүртээмж', text: 'Сайтаа интернетэд байршуулж, гар болон дэлгэц уншигчаар бүрэн шалгах.' },
]

const struggles = [
  {
    number: '01',
    title: 'Custom hook: useCart',
    icon: '🛒',
    label: 'CUSTOM HOOK',
    problem: 'Сагсны state, тоо болон нийт үнийг App дотор цэгцтэй салгаж удирдах.',
    fix: 'useCart() hook-д cart state, addToCart, clearCart, count, totalPrice-ийг нэгтгээд App дээр буцаасан утгуудыг ашиглав.',
    code: 'const { cart, addToCart } = useCart()',
    lesson: 'Дахин ашиглах логик component-оос тусдаа байж болно.',
  },
  {
    number: '02',
    title: 'Хаяг мөр: useHashRoute',
    icon: '#',
    label: 'REACT ROUTER',
    problem: '#/cart хаягт шилжсэн ч дэлгэцийн route шинэчлэгдэхгүй байх.',
    fix: 'Hash-ийг state-д уншиж, useEffect дотор hashchange сонсогч нэмээд cleanup-д removeEventListener дуудсан.',
    code: 'useEffect(() => { add; return remove }, [])',
    lesson: 'Browser-ийн event listener-ийг нэмэхээс гадна цэвэрлэх хэрэгтэй.',
  },
  {
    number: '03',
    title: 'Нууц үг солих API',
    icon: '🔐',
    label: 'SERVER · AUTH',
    problem: 'Хүсэлтэд нэвтрэх эрх, одоогийн нууц үг, шинэ нууц үгийн шалгалт дутуу байж болох.',
    fix: 'Token-ийг шалгаж 401, одоогийн нууц үг зөрвөл 403, шинэ нууц үг богино бол 400 буцааж, зөв үед hash-ийг шинэчилсэн.',
    code: 'POST /api/change-password',
    lesson: 'Алдаа бүрт зөв status code өгч, хариунд зөвхөн id/name/email буцаана.',
  },
  {
    number: '04',
    title: 'Захиалгыг POST-оор илгээх',
    icon: '📦',
    label: 'POST · JSON',
    problem: 'Захиалга амжилттай болсон эсэхийг батлахаас өмнө сагсыг хоослох эрсдэл.',
    fix: 'sending төлөвөөр давхар даралтыг хориглож, JSON POST хийн, response.ok-г шалгасны дараа orderId авч сагсыг цэвэрлэсэн.',
    code: 'POST /api/orders · JSON.stringify()',
    lesson: 'Алдаа гарвал сагсыг хэвээр үлдээж, амжилттай үед л баталгааны дугаар харуулна.',
  },
]

const amounts = [1000, 5000, 10000, 20000]
const STORAGE_KEY = 'my-journey-coffee-supporters'

function readSupporters() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

function cacheVerifiedSupporters(supporters) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(supporters))
  } catch {
    // The server remains the source of truth if local storage is unavailable.
  }
}

function formatMoney(amount) {
  return new Intl.NumberFormat('mn-MN').format(amount)
}

function App() {
  const [activeShelf, setActiveShelf] = useState(journeyStages[0].id)
  const [amount, setAmount] = useState(amounts[0])
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [supporters, setSupporters] = useState(readSupporters)
  const [supportersLoaded, setSupportersLoaded] = useState(false)
  const [notice, setNotice] = useState('')
  const [invoice, setInvoice] = useState(null)
  const [generatedQr, setGeneratedQr] = useState('')
  const [qrImageFailed, setQrImageFailed] = useState(false)
  const [paymentState, setPaymentState] = useState('idle')
  const [pollTick, setPollTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    if (!invoice?.qrText) return undefined

    QRCode.toDataURL(invoice.qrText, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
    }).then((dataUrl) => {
      if (!cancelled) setGeneratedQr(dataUrl)
    }).catch(() => {
      if (!cancelled) setGeneratedQr('')
    })

    return () => { cancelled = true }
  }, [invoice?.qrText])

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/supporters', { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Дэмжигчдийн жагсаалт ачаалсангүй.')
        return result
      })
      .then((result) => {
        setSupporters(result.supporters)
        cacheVerifiedSupporters(result.supporters)
        setSupportersLoaded(true)
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setSupporters([])
          setSupportersLoaded(true)
        }
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const cards = document.querySelectorAll('[data-shelf-id]')
    const observer = new IntersectionObserver((entries) => {
      const current = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => Math.abs(a.boundingClientRect.top - window.innerHeight / 2) - Math.abs(b.boundingClientRect.top - window.innerHeight / 2))[0]
      if (current) setActiveShelf(current.target.dataset.shelfId)
    }, { rootMargin: '-38% 0px -38% 0px', threshold: 0 })

    cards.forEach((card) => observer.observe(card))
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!invoice?.orderRef || paymentState !== 'pending') return undefined
    let stopped = false
    let checking = false

    async function checkPayment() {
      if (checking || stopped) return
      checking = true
      try {
        const response = await fetch(`/api/support/${encodeURIComponent(invoice.orderRef)}`)
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Төлбөрийн төлөв шалгаж чадсангүй.')
        if (result.status === 'paid') {
          setPaymentState('paid')
          setNotice('Төлбөр QPay-аар амжилттай баталгаажлаа. Баярлалаа!')
          const supportersResponse = await fetch('/api/supporters')
          if (supportersResponse.ok) {
            const updated = await supportersResponse.json()
            setSupporters(updated.supporters)
            cacheVerifiedSupporters(updated.supporters)
            setSupportersLoaded(true)
          }
        } else if (result.status === 'failed') {
          setPaymentState('failed')
          setNotice('Төлбөр хийгдсэнгүй. Шинэ нэхэмжлэл үүсгээд дахин оролдоно уу.')
        }
      } catch {
        if (!stopped) setNotice('Төлбөрийн төлөвийг шалгаж байна. Түр хүлээнэ үү.')
      } finally {
        checking = false
      }
    }

    void checkPayment()
    const timer = window.setInterval(checkPayment, 8000)
    return () => {
      stopped = true
      window.clearInterval(timer)
    }
  }, [invoice?.orderRef, paymentState, pollTick])

  async function handleSupport(event) {
    event.preventDefault()
    const cleanName = name.trim()
    if (!cleanName) {
      setNotice('Нэрээ бичээд дахин оролдоно уу.')
      return
    }
    setPaymentState('creating')
    setPayment(null)
    setInvoice(null)
    setGeneratedQr('')
    setQrImageFailed(false)
    setNotice('QPay нэхэмжлэл үүсгэж байна…')
    let invoiceCreated = false
    try {
      const response = await fetch('/api/support/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, customerName: cleanName, message: message.trim() }),
        signal: AbortSignal.timeout(18000),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Нэхэмжлэл үүсгэж чадсангүй.')
      setInvoice(result)
      setPaymentState('pending')
      setNotice('QPay QR эсвэл банкны аппын холбоосоор төлөөд, баталгаажихыг хүлээнэ үү.')
      invoiceCreated = true
    } catch (error) {
      setPaymentState('idle')
      setNotice(error.name === 'TimeoutError' || error.name === 'AbortError'
        ? 'Хүсэлтийн хугацаа дууслаа. Сервер Botxon-оос хариу аваагүй тул дахин оролдоно уу.'
        : error.message || 'QPay-тай холбогдож чадсангүй.')
    } finally {
      if (!invoiceCreated) setPaymentState('idle')
    }
  }

  const total = supporters.reduce((sum, supporter) => sum + Number(supporter.amount || 0), 0)
  const paymentBusy = paymentState === 'creating' || paymentState === 'pending'

  return (
    <>
      <header className="topbar">
        <a className="brand" href="#home" aria-label="Миний аялал — нүүр хуудас">
          <span className="brand-mark" aria-hidden="true">М</span>
          <span>Миний аялал<span className="brand-dot">.</span></span>
        </a>
        <nav aria-label="Үндсэн цэс">
          <a href="#journey">Хэрэгслийн тавиур</a>
          <a href="#mistake">Алдаа</a>
          <a href="#next">Дараагийн алхам</a>
        </nav>
        <a className="nav-cta" href="#coffee">☕ Дэмжих</a>
      </header>

      <main>
        <section className="hero section-wrap" id="home" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-line" /> SWE334 · ИНТЕРНЭТ ПРОГРАМЧЛАЛ</p>
            <h1 id="hero-title">Алхам бүрээр<br /><span>илүү бүтээлч.</span></h1>
            <p className="hero-lede">Сониуч асуултаас ажилладаг веб хүртэлх миний аялал.</p>
            <p className="hero-note">Энэ хичээл надад санаагаа жижиг хэсгүүдэд хувааж, туршиж, бодит веб болгон бүтээх итгэл өгсөн.</p>
            <a className="button button-dark" href="#journey">Аяллаа үзэх <span aria-hidden="true">↘</span></a>
          </div>
          <div className="hero-art" role="img" aria-label="Нар уулын цаана мандаж, майхан байрласан уулын дүрслэл">
            <div className="sun" />
            <div className="mountain mountain-back" />
            <div className="mountain mountain-front" />
            <div className="tent"><span /></div>
            <p className="art-caption">САНАА → ТУРШИЛТ → БҮТЭЭЛ</p>
            <span className="art-stamp" aria-hidden="true">✳</span>
          </div>
          <a className="scroll-cue" href="#journey"><span /> Доош гүйлгэж үргэлжлүүлэх</a>
        </section>

        <section className="journey section-wrap section-space" id="journey" aria-labelledby="journey-title">
          <div className="shelf-scene">
            <div className="shelf-intro">
              <p className="eyebrow"><span className="eyebrow-line" /> SWE334 · МИНИЙ СУРАЛЦСАН ЗАМ</p>
              <h2 id="journey-title">Миний аялал,<br /><span>найман алхмаар.</span></h2>
              <p>Хичээлийн сонгосон сэдвүүдээ өөрийн аяллын хэсэг болголоо. Дунд хэсгийг гүйлгэхэд баруун талын нэрс тухайн сэдвийг тодруулна.</p>
              <a className="button button-dark" href="#stage-1">Аяллыг эхлүүлэх <span aria-hidden="true">↘</span></a>
            </div>
            <div className="shelf-feature-list">
              {journeyStages.map((stage, index) => (
                <article className={`shelf-feature shelf-feature-${index + 1}${activeShelf === stage.id ? ' is-active' : ''}`} id={stage.id} data-shelf-id={stage.id} key={stage.id}>
                  <div className={`shelf-feature-art shelf-feature-art-${index + 1}`}><pre><code>{stage.example}</code></pre></div>
                  <div className="shelf-feature-body">
                    <div><p className="shelf-kicker">МИНИЙ СУРСАН НЬ</p><h3>{stage.name}</h3></div>
                    <p className="shelf-feature-description">{stage.details}</p>
                    <ul className="shelf-items">{stage.items.map((item) => <li key={item}>{item}</li>)}</ul>
                    <div className="shelf-feature-foot"><span>{stage.takeaway}</span><a href="#mistake" aria-label={`${stage.name} шатны гацсан алдаанууд`}>→</a></div>
                  </div>
                </article>
              ))}
            </div>
            <nav className="shelf-index" aria-label="Миний аяллын 8 шат">
              {journeyStages.map((stage) => <a className={activeShelf === stage.id ? 'active' : ''} href={`#${stage.id}`} aria-current={activeShelf === stage.id ? 'location' : undefined} key={stage.id}>{stage.name}</a>)}
            </nav>
          </div>
        </section>

        <section className="mistake" id="mistake" aria-labelledby="mistake-title">
          <div className="section-wrap mistake-inner">
            <div className="mistake-heading">
              <p className="eyebrow eyebrow-light"><span className="eyebrow-line" /> МИНИЙ ИХ ГАЦСАН ХЭСГҮҮД</p>
              <h2 id="mistake-title">Хэцүү даалгавар,<br />шийдсэн аргууд.</h2>
              <p>Надад хамгийн их цаг авсан дөрвөн хэсэг. Гацсан асуудлыг нэг нэгээр нь задалж, учрыг нь олж шийдсэн туршлага.</p>
            </div>
            <div className="struggle-grid">
              {struggles.map((item, index) => (
                <article className={`struggle-card struggle-card-${index + 1}`} key={item.number} style={{ '--card-index': index }}>
                  <div className={`struggle-visual struggle-visual-${index + 1}`} role="img" aria-label={`${item.title} сэдвийн дүрслэл`}><span aria-hidden="true">{item.icon}</span><small>{item.label}</small></div>
                  <div className="struggle-body">
                    <div className="struggle-top"><span>АЛДАА {item.number}</span><span className="pulse-dot" aria-hidden="true" /></div>
                    <h3>{item.title}</h3>
                    <p className="struggle-problem"><b>Гацсан нь</b> {item.problem}</p>
                    <p className="struggle-fix"><b>Шийдсэн нь</b> {item.fix}</p>
                    <code>{item.code}</code>
                    <p className="struggle-lesson"><span aria-hidden="true">↳</span> {item.lesson}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="next section-wrap section-space" id="next" aria-labelledby="next-title">
          <div className="section-heading">
            <div><p className="eyebrow"><span className="eyebrow-line" /> ҮРГЭЛЖЛЭЛ</p><h2 id="next-title">Дараагийн<br /><span>гурван алхам.</span></h2></div>
            <p className="section-intro">Энэ бол төгсгөл биш. Сурсан зүйлээ илүү бүрэн төсөл болгож, цааш нь туршмаар байна.</p>
          </div>
          <div className="plan-list">
            {plans.map((plan) => <article className="plan-row" key={plan.number}><span className="plan-number">{plan.number}</span><h3>{plan.title}</h3><p>{plan.text}</p><span className="plan-arrow" aria-hidden="true">↗</span></article>)}
          </div>
        </section>

        <section className="coffee" id="coffee" aria-labelledby="coffee-title">
          <div className="section-wrap coffee-inner">
            <div className="coffee-copy">
              <p className="eyebrow eyebrow-light"><span className="eyebrow-line" /> ЖИЖИГ ДЭМЖЛЭГ, ТОМ УРАМ</p>
              <h2 id="coffee-title">Надад кофе<br />авч өгөөрэй<span className="coffee-emoji" aria-hidden="true">☕</span></h2>
              <p>Дэмжлэгийн хэмжээг сонгоод QPay нэхэмжлэл үүсгэнэ. Төлбөр амжилттай баталгаажсаны дараа л жагсаалт болон нийт дүн шинэчлэгдэнэ.</p>
              <div className="coffee-stats"><div><strong>{supportersLoaded ? supporters.length : '…'}</strong><span>баталгаажсан дэмжигч</span></div><div><strong>{supportersLoaded ? `${formatMoney(total)} ₮` : '…'}</strong><span>баталгаажсан дүн</span></div></div>
              <p className="demo-note">Төлбөр QPay-аар хийгдэнэ. Дэмжлэгийн мөнгө таны Botxon-д бүртгүүлсэн банкны данс руу шилжинэ.</p>
            </div>
            <div className="coffee-panel">
              <form onSubmit={handleSupport}>
                <fieldset className="amount-options" disabled={paymentBusy}>
                  <legend>Дэмжлэгийн хэмжээг сонгох</legend>
                  {amounts.map((value) => <label className={amount === value ? 'amount-option selected' : 'amount-option'} key={value}><input type="radio" name="amount" value={value} checked={amount === value} onChange={() => setAmount(value)} /><span>{formatMoney(value)} ₮</span></label>)}
                </fieldset>
                <label className="field-label" htmlFor="supporter-name">Таны нэр</label>
                <input id="supporter-name" name="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Нэрээ бичнэ үү" autoComplete="name" maxLength={100} required disabled={paymentBusy} />
                <label className="field-label" htmlFor="supporter-message">Сэтгэгдэл <span>(заавал биш)</span></label>
                <textarea id="supporter-message" name="message" value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Урам өгөх үг үлдээгээрэй" rows="3" maxLength={240} disabled={paymentBusy} />
                <button className="button button-blue" type="submit" disabled={paymentBusy}>{paymentState === 'creating' ? 'Нэхэмжлэл үүсгэж байна…' : paymentState === 'pending' ? 'QPay-аар төлөх' : paymentState === 'paid' ? 'Дахин дэмжих' : 'QPay нэхэмжлэл үүсгэх'} <span aria-hidden="true">↗</span></button>
                <p className="form-notice" role="status" aria-live="polite">{notice}</p>
              </form>
              {invoice && paymentState !== 'failed' && <section className="qpay-invoice" aria-label="QPay нэхэмжлэл">
                <div className={`qpay-status ${paymentState === 'paid' ? 'is-paid' : ''}`}><span aria-hidden="true">{paymentState === 'paid' ? '✓' : '◷'}</span>{paymentState === 'paid' ? 'Төлбөр баталгаажлаа' : `Төлөх дүн: ${formatMoney(invoice.amount)} ₮`}</div>
                {paymentState === 'pending' && <>
                  {(invoice.qrImage && !qrImageFailed || generatedQr) && <img className="qpay-qr" src={invoice.qrImage && !qrImageFailed ? invoice.qrImage : generatedQr} alt={`${formatMoney(invoice.amount)} төгрөгийн QPay нэхэмжлэлийн QR код`} onError={() => setQrImageFailed(true)} />}
                  {invoice.shortUrl && <a className="qpay-short-link" href={invoice.shortUrl} target="_blank" rel="noreferrer">QPay төлбөрийн хуудас нээх ↗</a>}
                  {invoice.urls?.length > 0 && <div className="qpay-banks"><p>Банкны апп-аар төлөх</p>{invoice.urls.map((bank) => <a href={bank.link} key={`${bank.name}-${bank.link}`}>{bank.name} ↗</a>)}</div>}
                  {invoice.qrText && <details className="qpay-qr-text"><summary>QR текст харах</summary><code>{invoice.qrText}</code></details>}
                  {!invoice.qrImage && !generatedQr && !invoice.shortUrl && invoice.urls?.length === 0 && <p className="qpay-no-qr">QR мэдээлэл ирсэнгүй. Нэхэмжлэлээ дахин үүсгэнэ үү.</p>}
                  <button className="qpay-check" type="button" onClick={() => setPollTick((tick) => tick + 1)}>Төлбөр шалгах</button>
                </>}
              </section>}
              <div className="supporter-list">
                <div className="supporter-heading"><h3>Дэмжигчид</h3><span>{supportersLoaded ? `${supporters.length} нийт` : 'Ачаалж байна…'}</span></div>
                {!supportersLoaded ? <p className="empty-state">Баталгаажсан дэмжлэгүүдийг татаж байна…</p> : supporters.length === 0 ? <p className="empty-state">Одоогоор баталгаажсан дэмжлэг алга.</p> : <ul>{supporters.map((supporter) => <li key={supporter.id}><span className="avatar" aria-hidden="true">{supporter.name.slice(0, 1).toUpperCase()}</span><span className="supporter-detail"><b>{supporter.name}</b><small>{supporter.message || new Date(supporter.paidAt).toLocaleDateString('mn-MN')}</small></span><strong>{formatMoney(supporter.amount)} ₮</strong></li>)}</ul>}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer section-wrap">
        <a className="brand brand-footer" href="#home"><span className="brand-mark" aria-hidden="true">М</span><span>Миний аялал<span className="brand-dot">.</span></span></a>
        <p>SWE334 · Интернет програмчлалын семинар</p>
        <a href="#home" className="back-top">Эхлэл рүү ↑</a>
      </footer>
    </>
  )
}

export default App
