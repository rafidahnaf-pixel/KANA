import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Check,
  CheckCircle2,
  Clock3,
  CreditCard,
  Landmark,
  LoaderCircle,
  Lock,
  LogIn,
  MapPin,
  QrCode,
  Scale,
  ShieldCheck,
  Tag,
  Truck,
  Wallet,
  X,
  Zap,
} from 'lucide-react'
import QrisPayment from './QrisPayment'
import { PAYMENT_GROUPS, PAYMENT_METHODS, PROVINCES, SHIPPING_COURIERS } from '../data/content'
import { FREE_SHIPPING_THRESHOLD } from '../data/products'
import {
  DEFAULT_COURIER_ID,
  calculateShipping,
  getAvailableShippingOptions,
  getCourier,
  getPaymentMethod,
  getShippingEta,
  getShippingOption,
  getZoneForProvince,
  isCodEligible,
} from '../data/shipping'
import { PROMOS, evaluatePromo, normalizePromoCode, promoDescription, promoLabel } from '../data/promos'
import { cartWeightGrams } from '../data/facets'
import { api } from '../lib/api'
import { classNames, formatIDR } from '../lib/utils'
import { useEscape, useFocusTrap } from '../hooks'
import { useI18n } from '../context/I18nContext'
import { localizeLongDate } from '../lib/orders'

const ADDRESS_TOUCH_FIELDS = new Set(['phone', 'address', 'city', 'province', 'postalCode'])

const SHIPPING_ICONS = { reguler: Truck, ekspres: Zap, prioritas: Clock3 }
const PAYMENT_ICONS = {
  bca: Landmark,
  mandiri: Landmark,
  bni: Landmark,
  bri: Landmark,
  qris: QrCode,
  gopay: Wallet,
  ovo: Wallet,
  dana: Wallet,
  card: CreditCard,
  cod: Banknote,
}

function paymentStatusLabel(status) {
  if (status === 'paid') return 'Lunas'
  if (status === 'cod') return 'Bayar di tempat (COD)'
  if (status === 'refunded') return 'Dana dikembalikan'
  return 'Menunggu pembayaran'
}

const STEPS = [
  { id: 'shipping', num: '01', label: 'Pengiriman' },
  { id: 'payment', num: '02', label: 'Pembayaran' },
  { id: 'success', num: '03', label: 'Selesai' },
]

const INITIAL_FORM = {
  fullName: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  province: '',
  postalCode: '',
  notes: '',
}

function getShippingErrors(form) {
  const errors = {}
  if (form.fullName.trim().length < 3) errors.fullName = 'Nama lengkap minimal 3 karakter.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
    errors.email = 'Masukkan alamat email yang valid, contoh: nama@email.com.'
  }
  const phoneDigits = form.phone.replace(/\D/g, '')
  if (phoneDigits.length < 9 || phoneDigits.length > 15) {
    errors.phone = 'Nomor telepon harus terdiri dari 9–15 digit angka.'
  }
  if (form.address.trim().length < 10) {
    errors.address = 'Tulis alamat lengkap: nama jalan, nomor rumah, dan RT/RW.'
  }
  if (form.city.trim().length < 2) errors.city = 'Nama kota atau kabupaten wajib diisi.'
  if (!form.province) errors.province = 'Pilih provinsi pengiriman.'
  if (!/^\d{5}$/.test(form.postalCode.trim())) errors.postalCode = 'Kode pos harus 5 digit angka.'
  return errors
}

const FIELD_ORDER = ['fullName', 'email', 'phone', 'address', 'city', 'province', 'postalCode']

function Field({ id, label, error, optional, className, children }) {
  const { t } = useI18n()
  return (
    <div className={classNames('field', error && 'has-error', className)}>
      <label htmlFor={id}>
        {t(label)}
        {optional ? <span className="field__optional"> ({t('opsional')})</span> : null}
      </label>
      {children}
      {error ? (
        <p className="field__error" id={`${id}-error`} role="alert">
          {t(error)}
        </p>
      ) : null}
    </div>
  )
}

export default function CheckoutModal({
  user,
  items,
  subtotal,
  savedAddress = null,
  onAddressSaved,
  onClose,
  onOrderPlaced,
  onContinueShopping,
}) {
  useEscape(onClose)
  const trapRef = useFocusTrap(true)
  const { t, isEn } = useI18n()
  const lang = isEn ? 'en' : 'id'
  const shipLabel = (option) => (isEn && option?.labelEn ? option.labelEn : option?.label || '')
  const shipDesc = (option) => (isEn && option?.descEn ? option.descEn : option?.desc || '')
  const payLabel = (method) => (isEn && method?.labelEn ? method.labelEn : method?.label || '')
  const payDesc = (method) => (isEn && method?.descEn ? method.descEn : method?.desc || '')
  const paySteps = (method) => (isEn && Array.isArray(method?.stepsEn) ? method.stepsEn : method?.steps || [])
  const zoneLabel = (z) => (isEn && z?.labelEn ? z.labelEn : z?.label || '')
  const promoError = (result) => (isEn ? result?.errorEn || result?.error || '' : result?.error || '')

  const savedComplete = Boolean(savedAddress?.complete)
  const [step, setStep] = useState('shipping')
  const [form, setForm] = useState(() => {
    const base = {
      ...INITIAL_FORM,
      fullName: user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
    }
    if (savedAddress?.complete) {
      return {
        ...base,
        fullName: savedAddress.fullName || base.fullName,
        phone: savedAddress.phone || base.phone,
        address: savedAddress.address || '',
        city: savedAddress.city || '',
        province: savedAddress.province || '',
        postalCode: savedAddress.postalCode || '',
      }
    }
    return base
  })
  const [saveAddress, setSaveAddress] = useState(true)
  const addressTouchedRef = useRef(false)
  const savedAppliedRef = useRef(Boolean(savedAddress?.complete))
  const [errors, setErrors] = useState({})
  const [shippingId, setShippingId] = useState('reguler')
  const [courierId, setCourierId] = useState(DEFAULT_COURIER_ID)
  const [paymentId, setPaymentId] = useState('bca')
  const [promoInput, setPromoInput] = useState('')
  const [appliedPromoCode, setAppliedPromoCode] = useState('')
  const [promoFeedback, setPromoFeedback] = useState(null)
  const [isGift, setIsGift] = useState(false)
  const [giftNote, setGiftNote] = useState('')
  const [order, setOrder] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  // Dibaca oleh efek perpindahan langkah agar fokus awal tidak menimpa galat server
  // yang datang bersamaan dengan kembalinya form ke langkah pengiriman.
  const errorsRef = useRef(errors)
  errorsRef.current = errors

  // Alamat tersimpan bisa tiba setelah modal terbuka (profil masih dimuat); isi otomatis bila belum diubah.
  useEffect(() => {
    if (savedAppliedRef.current || !savedAddress?.complete || addressTouchedRef.current) return
    savedAppliedRef.current = true
    setForm((previous) => ({
      ...previous,
      fullName: savedAddress.fullName || previous.fullName,
      phone: savedAddress.phone || previous.phone,
      address: savedAddress.address || '',
      city: savedAddress.city || '',
      province: savedAddress.province || '',
      postalCode: savedAddress.postalCode || '',
    }))
  }, [savedAddress])

  useEffect(() => {
    // Di layar kecil, .checkout__grid menjadi area gulir tunggal; di desktop
    // .checkout__body yang menggulir. Reset semuanya agar tiap langkah dimulai dari atas.
    const root = trapRef.current
    if (root) {
      root.scrollTop = 0
      root
        .querySelectorAll('.checkout__grid, .checkout__body, .checkout__success, .checkout__left, .checkout__summary')
        .forEach((node) => {
          node.scrollTop = 0
        })
    }
    if (step === 'success') {
      document.getElementById('checkout-success-title')?.focus({ preventScroll: true })
    } else if (step === 'payment') {
      document.getElementById('pay-bca')?.focus({ preventScroll: true })
    } else {
      const currentErrors = errorsRef.current || {}
      const firstErrorKey = FIELD_ORDER.find((key) => currentErrors[key])
      const firstErrorField = firstErrorKey
        ? document.getElementById(`checkout-${firstErrorKey}`)
        : null
      if (firstErrorField) {
        firstErrorField.focus({ preventScroll: true })
        firstErrorField.scrollIntoView({ block: 'center', behavior: 'smooth' })
      } else {
        document.getElementById('checkout-fullName')?.focus({ preventScroll: true })
      }
    }
  }, [step, trapRef])

  /* ── Ongkos kirim otomatis: zona provinsi × layanan × kurir × berat ── */
  const zone = getZoneForProvince(form.province)
  const weightGrams = cartWeightGrams(items)
  const packagingKg = Math.max(1, Math.ceil(weightGrams / 1000))
  const courier = getCourier(courierId) || getCourier(DEFAULT_COURIER_ID)
  const availableShipping = getAvailableShippingOptions(form.province)
  const shippingOption =
    availableShipping.find((option) => option.id === shippingId) || availableShipping[0]
  const shippingQuote = calculateShipping({
    subtotal,
    province: form.province,
    weightGrams,
    shippingId: shippingOption.id,
    courierId: courier.id,
  })
  const shippingCost = shippingQuote.ok ? shippingQuote.cost : 0
  const freeThresholdRemaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal)

  /* ── Promo & voucher: dinilai ulang setiap subtotal/ongkir berubah ── */
  const appliedPromo = appliedPromoCode
    ? evaluatePromo({ code: appliedPromoCode, subtotal, shippingCost })
    : null
  const promoValid = Boolean(appliedPromo?.ok)
  const discount = promoValid ? appliedPromo.discount : 0
  const shippingDiscount = promoValid ? appliedPromo.shippingDiscount : 0
  const shippingPayable = Math.max(0, shippingCost - shippingDiscount)
  const total = Math.max(0, subtotal - discount + shippingPayable)
  const codAllowed = isCodEligible(total)
  const activePayment = getPaymentMethod(paymentId)
  const itemCount = items.reduce((sum, item) => sum + item.qty, 0)

  // COD otomatis dialihkan ke VA BCA bila total melewati batas COD.
  useEffect(() => {
    if (paymentId === 'cod' && !codAllowed) setPaymentId('bca')
  }, [paymentId, codAllowed])

  // Layanan Prioritas Jabodetabek tidak tersedia di luar zona Jabodetabek.
  useEffect(() => {
    if (!zone) return
    if (!availableShipping.some((option) => option.id === shippingId)) {
      setShippingId('reguler')
    }
  }, [zone, availableShipping, shippingId])

  const handleChange = (event) => {
    const { name, value } = event.target
    if (ADDRESS_TOUCH_FIELDS.has(name)) addressTouchedRef.current = true
    setForm((previous) => ({ ...previous, [name]: value }))
    if (errors[name]) {
      setErrors((previous) => {
        const next = { ...previous }
        delete next[name]
        return next
      })
    }
  }

  const applyPromo = (rawCode) => {
    const code = normalizePromoCode(rawCode)
    if (!code) {
      setPromoFeedback({ ok: false, text: t('Masukkan kode promo terlebih dahulu.') })
      return
    }
    const result = evaluatePromo({ code, subtotal, shippingCost })
    if (!result.ok) {
      setAppliedPromoCode('')
      setPromoFeedback({ ok: false, text: promoError(result) || t('Kode promo tidak dapat digunakan.') })
      return
    }
    setAppliedPromoCode(result.code)
    setPromoInput(result.code)
    setPromoFeedback({
      ok: true,
      text:
        result.promo.kind === 'shipping'
          ? t('Gratis ongkir diterapkan — Anda hemat {amount}.', {
              amount: formatIDR(result.shippingDiscount),
            })
          : t('{promo} diterapkan — Anda hemat {amount}.', {
              promo: promoLabel(result.promo, lang),
              amount: formatIDR(result.discount),
            }),
    })
  }

  const removePromo = () => {
    setAppliedPromoCode('')
    setPromoFeedback(null)
  }

  const focusFirstError = (fieldErrors) => {
    const firstKey = FIELD_ORDER.find((key) => fieldErrors[key])
    if (firstKey) {
      window.requestAnimationFrame(() => {
        const el = document.getElementById(`checkout-${firstKey}`)
        if (el) {
          el.focus()
          el.scrollIntoView({ block: 'center', behavior: 'smooth' })
        }
      })
    }
  }

  const handleShippingSubmit = (event) => {
    event.preventDefault()
    const nextErrors = getShippingErrors(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      focusFirstError(nextErrors)
      return
    }
    setStep('payment')
  }

  const handlePlaceOrder = async (event) => {
    event.preventDefault()
    if (submitting) return

    const nextErrors = getShippingErrors(form)
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      setStep('shipping')
      setSubmitError('')
      focusFirstError(nextErrors)
      return
    }

    const payload = {
      customer: {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        province: form.province,
        postalCode: form.postalCode.trim(),
        notes: form.notes.trim(),
      },
      shippingId: shippingOption.id,
      courier: courier.id,
      paymentId,
      promoCode: promoValid ? appliedPromo.code : '',
      isGift,
      giftNote: giftNote.trim(),
      items: items.map((item) => ({
        productId: item.product.id,
        color: item.color,
        size: item.size || '',
        qty: item.qty,
      })),
    }

    setSubmitting(true)
    setSubmitError('')
    const result = await onOrderPlaced(payload)
    setSubmitting(false)

    if (result?.ok && result.order) {
      setOrder(result.order)
      setErrors({})
      setStep('success')
      // Buku alamat: simpan alamat pengiriman terbaru untuk mengisi checkout berikutnya.
      if (saveAddress) {
        const { fullName, phone, address, city, province, postalCode } = payload.customer
        api
          .put('/api/profile/address', { fullName, phone, address, city, province, postalCode })
          .then((data) => {
            if (data?.address) onAddressSaved?.(data.address)
          })
          .catch(() => {
            // Pesanan sudah tercatat; gagal menyimpan alamat tidak mengganggu alur checkout.
          })
      }
      return
    }

    // Galat khusus promo/pembayaran: kembali ke langkah pembayaran agar mudah diperbaiki.
    if (result?.code === 'PROMO_INVALID') {
      setAppliedPromoCode('')
      setPromoFeedback({ ok: false, text: promoError(result) || t('Kode promo tidak dapat digunakan.') })
      setSubmitError(promoError(result) || t('Kode promo tidak dapat digunakan.'))
      setStep('payment')
      return
    }
    if (result?.code === 'COD_UNAVAILABLE' || result?.code === 'COD_NOT_ELIGIBLE') {
      setPaymentId('bca')
      setSubmitError(result.error || t('COD tidak tersedia untuk total pesanan ini.'))
      setStep('payment')
      return
    }
    if (result?.code === 'SHIPPING_UNAVAILABLE') {
      setSubmitError(result.error || t('Layanan pengiriman tidak tersedia untuk alamat ini.'))
      setStep('shipping')
      return
    }

    // Galat validasi alamat dari server: kembali ke langkah pengiriman dan tandai isiannya.
    const fieldErrors = result?.errors && typeof result.errors === 'object' ? result.errors : null
    if (fieldErrors && Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors)
      setSubmitError(result.error || t('Periksa kembali data pengiriman Anda.'))
      setStep('shipping')
      // Fokus ke kolom bermasalah pertama diatur oleh efek perpindahan langkah.
      return
    }
    setSubmitError(result?.error || t('Pesanan tidak dapat dibuat. Silakan coba lagi.'))
  }

  const inputA11y = (name) => ({
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `checkout-${name}-error` : undefined,
  })

  if (step !== 'success' && items.length === 0) {
    return null
  }

  const activeStepIndex = STEPS.findIndex((item) => item.id === step)

  return (
    <div className="modal-root modal-root--checkout">
      <div className="overlay-backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={trapRef}
        className={classNames('checkout', step === 'success' && 'checkout--success')}
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-title"
        tabIndex={-1}
      >
        <header className="checkout__head">
          <div className="checkout__head-title">
            <Lock size={16} strokeWidth={1.8} aria-hidden="true" />
            <h2 id="checkout-title">Checkout</h2>
          </div>

          <ol className="checkout__steps" aria-label={t('Tahap checkout')}>
            {STEPS.map((item, index) => (
              <li
                key={item.id}
                className={classNames(
                  'checkout__step',
                  index === activeStepIndex && 'is-active',
                  index < activeStepIndex && 'is-done',
                )}
                aria-current={index === activeStepIndex ? 'step' : undefined}
              >
                <span className="checkout__step-num">
                  {index < activeStepIndex ? <Check size={12} strokeWidth={2.5} aria-hidden="true" /> : item.num}
                </span>
                <span className="checkout__step-label">{t(item.label)}</span>
              </li>
            ))}
          </ol>

          <button type="button" className="overlay-close" onClick={onClose} aria-label={t('Tutup checkout')}>
            <X size={21} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </header>

        {step === 'success' && order ? (
          <div key="success" className="checkout__success">
            <span className="checkout__success-icon" aria-hidden="true">
              <Check size={30} strokeWidth={2} />
            </span>
            <span className="eyebrow">{t('Pesanan Dikonfirmasi')}</span>
            <h3 id="checkout-success-title" tabIndex={-1}>
              {t('Terima kasih, {name}!', { name: order.customer.fullName.split(' ')[0] })}
            </h3>
            <p className="checkout__success-lead">
              {t('Pesanan')} <strong>{order.id}</strong>{' '}
              {t('sudah tercatat di server KANA dan kini berstatus')}{' '}
              <strong>{t('Diproses')}</strong>.{' '}
              {t('Pantau perkembangannya di halaman Akun Saya — Admin akan memperbarui status saat pesanan dikemas, dikirim, hingga selesai. Paspor produk digital untuk setiap unit juga sudah terbit di Koleksi Saya.')}
            </p>

            <div className="checkout__success-card">
              <div className="checkout__success-info">
                <div>
                  <span>{t('Nomor pesanan')}</span>
                  <strong>{order.id}</strong>
                </div>
                <div>
                  <span>{t('Metode pembayaran')}</span>
                  <strong>{payLabel(getPaymentMethod(order.paymentId)) || order.paymentLabel}</strong>
                </div>
                <div>
                  <span>{t('Status pembayaran')}</span>
                  <strong>{t(paymentStatusLabel(order.paymentStatus))}</strong>
                </div>
                <div>
                  <span>{t('Pengiriman')}</span>
                  <strong>
                    {getCourier(order.courier)?.label || order.courierLabel || t('Kurir')} ·{' '}
                    {shipLabel(getShippingOption(order.shippingId)) || order.shippingLabel} ·{' '}
                    {order.shippingZone
                      ? getShippingEta(getShippingOption(order.shippingId), order.shippingZone, lang)
                      : order.shippingEta}
                  </strong>
                </div>
                <div>
                  <span>{t('Estimasi tiba')}</span>
                  <strong>{localizeLongDate(order.estimatedDelivery, isEn ? 'en-US' : 'id-ID')}</strong>
                </div>
                <div className="checkout__success-info--wide">
                  <span>{t('Dikirim ke')}</span>
                  <strong>
                    {order.customer.fullName} · {order.customer.phone}
                    <br />
                    {order.customer.address}, {order.customer.city}, {order.customer.province}{' '}
                    {order.customer.postalCode}
                  </strong>
                </div>
              </div>

              <ul className="summary-items checkout__success-items">
                {order.items.map((item) => (
                  <li key={`${item.id}-${item.color}`} className="summary-item">
                    <span className="summary-item__media">
                      <img src={item.image} alt="" aria-hidden="true" />
                      <span className="summary-item__qty">{item.qty}</span>
                    </span>
                    <span className="summary-item__info">
                      <span className="summary-item__name">{item.name}</span>
                      <span className="summary-item__variant">
                        {item.color}
                        {item.size ? ` · ${t('Ukuran')} ${item.size}` : ''}
                      </span>
                    </span>
                    <span className="summary-item__price">{formatIDR(item.price * item.qty)}</span>
                  </li>
                ))}
              </ul>

              <div className="summary-totals">
                <div>
                  <span>{t('Subtotal ({n} item)', { n: order.itemCount })}</span>
                  <span>{formatIDR(order.subtotal)}</span>
                </div>
                {order.discount > 0 ? (
                  <div className="summary-totals__discount">
                    <span>{t('Diskon promo')} {order.promoCode ? `(${order.promoCode})` : ''}</span>
                    <span>−{formatIDR(order.discount)}</span>
                  </div>
                ) : null}
                <div>
                  <span>{t('Pengiriman')}</span>
                  <span>{order.shippingCost === 0 ? t('Gratis') : formatIDR(order.shippingCost)}</span>
                </div>
                {order.shippingDiscount > 0 ? (
                  <div className="summary-totals__discount">
                    <span>{t('Potongan ongkir')} {order.promoCode ? `(${order.promoCode})` : ''}</span>
                    <span>−{formatIDR(order.shippingDiscount)}</span>
                  </div>
                ) : null}
                <div className="summary-totals__grand">
                  <span>{t('Total')}</span>
                  <strong>{formatIDR(order.total)}</strong>
                </div>
              </div>
            </div>

            {(() => {
              const paidMethod = getPaymentMethod(order.paymentId)
              return (
                <div className="checkout__pay-instructions">
                  <div className="checkout__pay-instructions-head">
                    <span className="eyebrow">{t('Instruksi pembayaran · simulasi')}</span>
                    <h4>
                      {payLabel(paidMethod) || order.paymentLabel}
                      {order.paymentCode ? (
                        <span className="checkout__pay-code">
                          {order.paymentId === 'qris' ? t('Kode') : t('No. pembayaran')}: <strong>{order.paymentCode}</strong>
                        </span>
                      ) : null}
                    </h4>
                  </div>
                  {order.paymentId === 'qris' ? <QrisPayment amount={order.total} /> : null}
                  <ol className="checkout__pay-steps">
                    {paySteps(paidMethod).map((stepText, index) => (
                      <li key={index}>
                        <span aria-hidden="true">{index + 1}</span>
                        <p>{stepText}</p>
                      </li>
                    ))}
                  </ol>
                  {order.paymentId !== 'cod' && order.paymentId !== 'qris' ? (
                    <p className="checkout__pay-hint">
                      <Clock3 size={14} strokeWidth={1.8} aria-hidden="true" />
                      {t('Selesaikan pembayaran sebelum')} <strong>24 {t('jam')}</strong>;{' '}
                      {t('Admin akan mengonfirmasi pembayaran Anda secara manual pada mode simulasi ini.')}
                    </p>
                  ) : null}
                </div>
              )
            })()}

            <p className="checkout__demo-note">
              <ShieldCheck size={15} strokeWidth={1.7} aria-hidden="true" />
              {order.paymentId === 'qris'
                ? t('Pembayaran masih simulasi — QRIS tidak nyata dan tidak ada transaksi yang diproses. Pesanan tercatat di backend KANA untuk diproses Admin, tetapi tidak ada produk fisik yang dikirim.')
                : t('Pembayaran masih simulasi — tidak ada transaksi nyata yang diproses. Pesanan tercatat di backend KANA untuk diproses Admin, tetapi tidak ada produk fisik yang dikirim.')}{' '}
              {t('Email konfirmasi dan pesan WhatsApp juga hanya disimulasikan — lihat di Akun Saya → Notifikasi.')}
            </p>

            <div className="checkout__success-actions">
              <button type="button" className="btn btn--primary btn--lg" onClick={onContinueShopping}>
                {t('Lanjut Belanja')}
                <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </button>
              <a href="#/akun" className="btn btn--outline btn--lg" onClick={onClose}>
                <LogIn size={18} strokeWidth={1.8} aria-hidden="true" />
                {t('Lihat Pesanan Saya')}
              </a>
              <button type="button" className="btn btn--ghost btn--lg" onClick={onClose}>
                {t('Tutup')}
              </button>
            </div>
          </div>
        ) : (
          <div key="steps" className="checkout__grid">
            {step === 'shipping' ? (
              <form className="checkout__left" onSubmit={handleShippingSubmit} noValidate>
                <div className="checkout__body">
                  <div className="checkout__heading">
                    <h3>{t('Informasi Pengiriman')}</h3>
                    <p>
                      {user
                        ? t('Nama dan kontak diisi otomatis dari akun Anda — masih bisa diubah bila penerima berbeda.')
                        : t('Lengkapi data penerima. Kami hanya menggunakan data ini untuk memproses pesanan Anda.')}
                    </p>
                  </div>
                  {submitError ? (
                    <div className="auth-alert checkout__submit-error" id="checkout-submit-error" role="alert">
                      <AlertCircle size={18} strokeWidth={1.9} aria-hidden="true" />
                      <span>{t(submitError)}</span>
                    </div>
                  ) : null}

                  {user ? (
                    <p className="checkout__prefill">
                      <ShieldCheck size={15} strokeWidth={1.8} aria-hidden="true" />
                      <span>
                        {t('Terisi dari akun')} <strong>{user.email}</strong>
                        {savedComplete ? ` ${t('dan alamat pengiriman tersimpan')}` : ''} —{' '}
                        {t('masih bisa diubah bila penerima berbeda.')}
                      </span>
                    </p>
                  ) : null}

                  <div className="checkout__fields">
                    <Field id="checkout-fullName" label="Nama lengkap" error={errors.fullName} className="field--full">
                      <input
                        id="checkout-fullName"
                        name="fullName"
                        type="text"
                        autoComplete="name"
                        placeholder={t('Contoh: Nadya Prameswari')}
                        value={form.fullName}
                        onChange={handleChange}
                        {...inputA11y('fullName')}
                      />
                    </Field>

                    <Field id="checkout-email" label="Email" error={errors.email}>
                      <input
                        id="checkout-email"
                        name="email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        placeholder="nama@email.com"
                        value={form.email}
                        onChange={handleChange}
                        {...inputA11y('email')}
                      />
                    </Field>

                    <Field id="checkout-phone" label="Nomor telepon" error={errors.phone}>
                      <input
                        id="checkout-phone"
                        name="phone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        placeholder="0812-3456-7890"
                        value={form.phone}
                        onChange={handleChange}
                        {...inputA11y('phone')}
                      />
                    </Field>

                    <Field id="checkout-address" label="Alamat lengkap" error={errors.address} className="field--full">
                      <textarea
                        id="checkout-address"
                        name="address"
                        rows={2}
                        autoComplete="street-address"
                        placeholder={t('Nama jalan, nomor rumah, RT/RW, kelurahan, kecamatan')}
                        value={form.address}
                        onChange={handleChange}
                        {...inputA11y('address')}
                      />
                    </Field>

                    <Field id="checkout-city" label="Kota / Kabupaten" error={errors.city}>
                      <input
                        id="checkout-city"
                        name="city"
                        type="text"
                        autoComplete="address-level2"
                        placeholder={t('Contoh: Jakarta Selatan')}
                        value={form.city}
                        onChange={handleChange}
                        {...inputA11y('city')}
                      />
                    </Field>

                    <Field id="checkout-province" label="Provinsi" error={errors.province}>
                      <div className="select-wrap">
                        <select
                          id="checkout-province"
                          name="province"
                          autoComplete="address-level1"
                          value={form.province}
                          onChange={handleChange}
                          {...inputA11y('province')}
                        >
                          <option value="">{t('Pilih provinsi')}</option>
                          {PROVINCES.map((province) => (
                            <option key={province} value={province}>
                              {province}
                            </option>
                          ))}
                        </select>
                      </div>
                    </Field>

                    <Field id="checkout-postalCode" label="Kode pos" error={errors.postalCode}>
                      <input
                        id="checkout-postalCode"
                        name="postalCode"
                        type="text"
                        inputMode="numeric"
                        autoComplete="postal-code"
                        maxLength={5}
                        placeholder="12190"
                        value={form.postalCode}
                        onChange={handleChange}
                        {...inputA11y('postalCode')}
                      />
                    </Field>

                    <Field id="checkout-notes" label="Catatan untuk kurir" optional className="field--full">
                      <input
                        id="checkout-notes"
                        name="notes"
                        type="text"
                        placeholder={t('Contoh: titip ke resepsionis lantai 3')}
                        value={form.notes}
                        onChange={handleChange}
                      />
                    </Field>

                    <div className="checkout__save-address field--full">
                      <label className="checkbox">
                        <input
                          type="checkbox"
                          checked={saveAddress}
                          onChange={(event) => setSaveAddress(event.target.checked)}
                        />
                        <span className="checkbox__box" aria-hidden="true">
                          <Check size={13} strokeWidth={2.6} />
                        </span>
                        <span>
                          <strong>{savedComplete ? t('Perbarui alamat tersimpan') : t('Simpan alamat ini')}</strong>
                          <span>
                            {t('Dipakai otomatis pada checkout berikutnya. Bisa dihapus kapan pun dari halaman Akun.')}
                          </span>
                        </span>
                      </label>
                    </div>
                  </div>

                  <fieldset className="checkout__group checkout__shipping-group">
                    <legend>{t('Kurir & layanan pengiriman')}</legend>

                    <div className="courier-block">
                      <div className="courier-block__head">
                        <span className="courier-block__label">
                          <Truck size={15} strokeWidth={1.8} aria-hidden="true" /> {t('Pilih kurir')}
                        </span>
                        <span className="courier-block__zone">
                          <MapPin size={13} strokeWidth={1.8} aria-hidden="true" />
                          {zone
                            ? t('Zona {zone}', { zone: zoneLabel(zone) })
                            : t('Pilih provinsi untuk menghitung tarif')}
                        </span>
                      </div>
                      <div className="courier-picker" role="group" aria-label={t('Pilih kurir pengiriman')}>
                        {SHIPPING_COURIERS.map((item) => {
                          const active = item.id === courier.id
                          return (
                            <button
                              key={item.id}
                              type="button"
                              className={classNames('courier-chip', active && 'is-active')}
                              onClick={() => setCourierId(item.id)}
                              aria-pressed={active}
                            >
                              {item.label}
                            </button>
                          )
                        })}
                      </div>
                      <p className="courier-block__meta">
                        <Scale size={14} strokeWidth={1.8} aria-hidden="true" />
                        {t('Berat timbul {weight} · {kg} kg ditagihkan', {
                          weight: weightGrams > 0 ? `${new Intl.NumberFormat('id-ID').format(weightGrams)} g` : '—',
                          kg: packagingKg,
                        })}
                        {zone ? ` · ${courier.label} ${getCourier(courier.id)?.full || ''}` : ''}
                      </p>
                    </div>

                    <div className="option-cards">
                      {availableShipping.map((option) => {
                        const Icon = SHIPPING_ICONS[option.id] || Truck
                        const quote = calculateShipping({
                          subtotal,
                          province: form.province,
                          weightGrams,
                          shippingId: option.id,
                          courierId: courier.id,
                        })
                        const active = shippingOption.id === option.id
                        const etaText = zone ? getShippingEta(option, zone.id, lang) : t('Pilih provinsi dulu')
                        return (
                          <label key={option.id} className={classNames('option-card', active && 'is-active')}>
                            <input
                              type="radio"
                              name="shipping"
                              value={option.id}
                              checked={active}
                              onChange={() => {
                                setShippingId(option.id)
                                if (submitError) setSubmitError('')
                              }}
                            />
                            <span className="option-card__icon" aria-hidden="true">
                              <Icon size={19} strokeWidth={1.6} />
                            </span>
                            <span className="option-card__text">
                              <span className="option-card__title">
                                {shipLabel(option)}
                                <span className="option-card__eta">{etaText}</span>
                              </span>
                              <span className="option-card__desc">{shipDesc(option)}</span>
                              {zone && quote.ok && quote.baseCost > 0 && quote.cost === 0 ? (
                                <span className="option-card__strike">
                                  <s>{formatIDR(quote.baseCost)}</s> ·{' '}
                                  {t('Gratis ongkir untuk belanja ≥ {amount}', {
                                    amount: formatIDR(FREE_SHIPPING_THRESHOLD),
                                  })}
                                </span>
                              ) : null}
                            </span>
                            <span className="option-card__price">
                              {!zone ? (
                                <span className="option-card__price-pending">—</span>
                              ) : quote.cost === 0 ? (
                                t('Gratis')
                              ) : (
                                formatIDR(quote.cost)
                              )}
                            </span>
                          </label>
                        )
                      })}
                    </div>
                    <p className="shipping-calc-note">
                      {zone ? (
                        <>
                          {shippingQuote.ok && shippingCost > 0 ? (
                            <>
                              {t('Tarif {courier} {service} ke zona {zone}:', {
                                courier: courier.label,
                                service: shipLabel(shippingOption),
                                zone: zoneLabel(zone),
                              })}{' '}
                              <strong>{formatIDR(shippingCost)}</strong> {t('untuk')} {packagingKg} kg
                              {weightGrams > 0 ? ` (${new Intl.NumberFormat('id-ID').format(weightGrams)} g)` : ''}.
                            </>
                          ) : (
                            <>
                              <CheckCircle2 size={14} strokeWidth={1.9} aria-hidden="true" />{' '}
                              {t('Layanan {service} gratis untuk pesanan ini.', {
                                service: shipLabel(shippingOption),
                              })}
                            </>
                          )}{' '}
                          {freeThresholdRemaining === 0 ? (
                            <>{t('Gratis ongkir berlaku untuk layanan Reguler.')}</>
                          ) : (
                            <>
                              {t('Tambah')} <strong>{formatIDR(freeThresholdRemaining)}</strong>{' '}
                              {t('lagi untuk gratis ongkir layanan Reguler.')}
                            </>
                          )}
                        </>
                      ) : (
                        t('Tarif dan estimasi tiba dihitung otomatis dari provinsi tujuan, kurir, layanan, dan berat paket.')
                      )}
                    </p>
                  </fieldset>

                  <div className="checkout__gift">
                    <label className="checkbox">
                      <input
                        type="checkbox"
                        checked={isGift}
                        onChange={(event) => setIsGift(event.target.checked)}
                      />
                      <span className="checkbox__box" aria-hidden="true">
                        <Check size={13} strokeWidth={2.6} />
                      </span>
                      <span>
                        <strong>{t('Kirim sebagai hadiah')}</strong>
                        <span>{t('Sembunyikan harga pada struk dan sertakan kartu ucapan kosong. Gratis.')}</span>
                      </span>
                    </label>
                    {isGift ? (
                      <div className="field checkout__gift-note">
                        <label htmlFor="checkout-giftNote">
                          {t('Pesan pada kartu ucapan')} <span className="field__optional">({t('opsional')})</span>
                        </label>
                        <textarea
                          id="checkout-giftNote"
                          rows={2}
                          maxLength={160}
                          placeholder={t('Contoh: Selamat ulang tahun, semoga suka!')}
                          value={giftNote}
                          onChange={(event) => setGiftNote(event.target.value)}
                        />
                      </div>
                    ) : null}
                  </div>
                </div>

                <footer className="checkout__foot">
                  <span className="checkout__foot-note">{t('Langkah 1 dari 2 · Data Anda aman bersama kami')}</span>
                  <button type="submit" className="btn btn--primary btn--lg">
                    {t('Lanjut ke Pembayaran')}
                    <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                </footer>
              </form>
            ) : (
              <form className="checkout__left" onSubmit={handlePlaceOrder} noValidate>
                <div className="checkout__body">
                  <div className="checkout__heading checkout__heading--row">
                    <div>
                      <h3>{t('Metode Pembayaran')}</h3>
                      <p>{t('Pilih cara pembayaran yang paling nyaman untuk Anda.')}</p>
                    </div>
                    <button type="button" className="link-arrow link-arrow--small" onClick={() => setStep('shipping')}>
                      <ArrowLeft size={15} strokeWidth={1.8} aria-hidden="true" />
                      {t('Ubah pengiriman')}
                    </button>
                  </div>

                  <div className="checkout__recap">
                    <div>
                      <span className="checkout__recap-label">{t('Dikirim ke')}</span>
                      <strong>{form.fullName.trim()}</strong>
                      <p>
                        {form.address.trim()}, {form.city.trim()}, {form.province} {form.postalCode.trim()}
                      </p>
                      <p>
                        {form.email.trim()} · {form.phone.trim()}
                      </p>
                    </div>
                    <div>
                      <span className="checkout__recap-label">{t('Metode pengiriman')}</span>
                      <strong>
                        {courier.label} · {shipLabel(shippingOption)} ·{' '}
                        {getShippingEta(shippingOption, zone?.id, lang)}
                      </strong>
                      <p>{shipDesc(shippingOption)}</p>
                      <p>
                        {zone ? `${t('Zona')} ${zoneLabel(zone)}` : ''} · {packagingKg} kg ·{' '}
                        {shippingCost === 0 ? t('Gratis ongkir') : formatIDR(shippingCost)}
                      </p>
                      {isGift ? <p className="checkout__recap-gift">{t('Dikirim sebagai hadiah')}</p> : null}
                    </div>
                  </div>

                  <section className="checkout__promo" aria-labelledby="checkout-promo-title">
                    <div className="checkout__promo-head">
                      <h4 id="checkout-promo-title">
                        <Tag size={15} strokeWidth={1.8} aria-hidden="true" /> {t('Kode promo & voucher')}
                      </h4>
                      {promoValid ? (
                        <span className="checkout__promo-active">
                          <CheckCircle2 size={14} strokeWidth={1.9} aria-hidden="true" /> {appliedPromo.code} {t('aktif')}
                        </span>
                      ) : null}
                    </div>
                    <div className="checkout__promo-row">
                      <input
                        id="checkout-promo"
                        type="text"
                        className="input"
                        value={promoInput}
                        onChange={(event) => {
                          setPromoInput(event.target.value.toUpperCase())
                          setPromoFeedback(null)
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault()
                            applyPromo(promoInput)
                          }
                        }}
                        placeholder={t('Contoh: KANA10')}
                        autoComplete="off"
                        maxLength={30}
                        aria-label={t('Kode promo')}
                        aria-invalid={promoFeedback && !promoFeedback.ok ? true : undefined}
                        aria-describedby="checkout-promo-feedback"
                      />
                      {promoValid ? (
                        <button type="button" className="btn btn--ghost btn--sm" onClick={removePromo}>
                          {t('Hapus')}
                        </button>
                      ) : (
                        <button type="button" className="btn btn--outline btn--sm" onClick={() => applyPromo(promoInput)}>
                          {t('Terapkan')}
                        </button>
                      )}
                    </div>

                    {appliedPromoCode && appliedPromo && !appliedPromo.ok ? (
                      <p className="checkout__promo-msg is-error" id="checkout-promo-feedback" role="status">
                        <AlertCircle size={14} strokeWidth={1.9} aria-hidden="true" />
                        <span>
                          {promoError(appliedPromo)} {t('Kode dilepas dari pesanan ini.')}{' '}
                          <button type="button" className="link-inline" onClick={removePromo}>
                            {t('Hapus kode')}
                          </button>
                        </span>
                      </p>
                    ) : promoFeedback ? (
                      <p
                        className={classNames('checkout__promo-msg', promoFeedback.ok ? 'is-ok' : 'is-error')}
                        id="checkout-promo-feedback"
                        role="status"
                      >
                        {promoFeedback.ok ? (
                          <CheckCircle2 size={14} strokeWidth={1.9} aria-hidden="true" />
                        ) : (
                          <AlertCircle size={14} strokeWidth={1.9} aria-hidden="true" />
                        )}
                        <span>{promoFeedback.text}</span>
                      </p>
                    ) : (
                      <p className="checkout__promo-msg" id="checkout-promo-feedback">
                        {promoValid
                          ? promoDescription(appliedPromo.promo, lang)
                          : t('Punya kode promo? Masukkan di atas, atau coba salah satu di bawah ini.')}
                      </p>
                    )}

                    <div className="promo-chips" role="group" aria-label={t('Contoh kode promo')}>
                      {PROMOS.map((promo) => {
                        const active = promoValid && appliedPromo.code === promo.code
                        return (
                          <button
                            key={promo.code}
                            type="button"
                            className={classNames('promo-chip', active && 'is-active')}
                            onClick={() => applyPromo(promo.code)}
                            title={promoDescription(promo, lang)}
                          >
                            <strong>{promo.code}</strong>
                            <span>{promoLabel(promo, lang)}</span>
                          </button>
                        )
                      })}
                    </div>
                  </section>

                  <fieldset className="checkout__group">
                    <legend>{t('Pilih pembayaran')}</legend>
                    {PAYMENT_GROUPS.map((group) => {
                      const methods = PAYMENT_METHODS.filter((method) => method.group === group.id)
                      if (methods.length === 0) return null
                      return (
                        <div key={group.id} className="pay-group">
                          <h5 className="pay-group__title">{isEn && group.labelEn ? group.labelEn : group.label}</h5>
                          <div className="option-cards pay-group__cards">
                            {methods.map((method) => {
                              const Icon = PAYMENT_ICONS[method.id] || CreditCard
                              const active = paymentId === method.id
                              const blocked = Boolean(method.cod && !codAllowed)
                              return (
                                <label
                                  key={method.id}
                                  className={classNames('option-card', active && 'is-active', blocked && 'is-disabled')}
                                >
                                  <input
                                    id={`pay-${method.id}`}
                                    type="radio"
                                    name="payment"
                                    value={method.id}
                                    checked={active}
                                    disabled={blocked}
                                    onChange={() => {
                                      setPaymentId(method.id)
                                      if (submitError) setSubmitError('')
                                    }}
                                  />
                                  <span className="option-card__icon" aria-hidden="true">
                                    <Icon size={19} strokeWidth={1.6} />
                                  </span>
                                  <span className="option-card__text">
                                    <span className="option-card__title">{payLabel(method)}</span>
                                    <span className="option-card__desc">
                                      {blocked
                                        ? t('Tidak tersedia: total pesanan melebihi batas COD {max}.', {
                                            max: formatIDR(5000000),
                                          })
                                        : payDesc(method)}
                                    </span>
                                  </span>
                                  <span className="option-card__radio" aria-hidden="true" />
                                </label>
                              )
                            })}
                          </div>
                        </div>
                      )
                    })}
                  </fieldset>

                  {paymentId === 'qris' ? (
                    <QrisPayment amount={total} />
                  ) : activePayment?.steps?.length ? (
                    <div className="checkout__pay-preview">
                      <h5>
                        {payLabel(activePayment)}
                        {activePayment.cod ? ` · ${t('siapkan uang pas')}` : ''}
                      </h5>
                      <ol>
                        {paySteps(activePayment).map((stepText, index) => (
                          <li key={index}>
                            <span aria-hidden="true">{index + 1}</span>
                            <p>{stepText}</p>
                          </li>
                        ))}
                      </ol>
                      {activePayment.codePrefix ? (
                        <p className="checkout__pay-preview-note">
                          {activePayment.group === 'va' ? t('Nomor Virtual Account') : t('Kode pembayaran')}{' '}
                          {t('dibuat otomatis setelah pesanan dibuat dan tampil di halaman pesanan Anda.')}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="checkout__secure">
                    <ShieldCheck size={19} strokeWidth={1.6} aria-hidden="true" />
                    <p>
                      <strong>{t('Data pembayaran Anda terlindungi.')}</strong>{' '}
                      {t('Simulasi ini tidak meminta atau menyimpan nomor kartu. Pada toko produksi, Anda akan diarahkan ke halaman aman bank atau penyedia pembayaran untuk menyelesaikan transaksi.')}
                    </p>
                  </div>

                  <p className="checkout__demo-note checkout__demo-note--inline">
                    {paymentId === 'qris'
                      ? t('Mode simulasi: QRIS di atas hanya tampilan dan tidak terhubung ke penyedia pembayaran mana pun. Saat Anda menekan Buat Pesanan, pesanan dicatat di server KANA tanpa pembayaran nyata.')
                      : t('Mode simulasi: tidak ada pembayaran nyata. Saat Anda menekan Buat Pesanan, pesanan dicatat di server KANA dan siap diproses Admin.')}
                  </p>

                  {submitError ? (
                    <div className="auth-alert checkout__submit-error" role="alert">
                      <AlertCircle size={18} strokeWidth={1.9} aria-hidden="true" />
                      <span>{t(submitError)}</span>
                    </div>
                  ) : null}
                </div>

                <footer className="checkout__foot">
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => {
                      setSubmitError('')
                      setStep('shipping')
                    }}
                    disabled={submitting}
                  >
                    <ArrowLeft size={17} strokeWidth={1.8} aria-hidden="true" />
                    {t('Kembali')}
                  </button>
                  <button
                    type="submit"
                    className="btn btn--primary btn--lg"
                    disabled={submitting}
                    aria-busy={submitting || undefined}
                  >
                    {submitting ? (
                      <>
                        <LoaderCircle size={18} strokeWidth={2} className="spin" aria-hidden="true" />
                        {t('Memproses pesanan…')}
                      </>
                    ) : (
                      <>
                        {isEn ? 'Place Order' : 'Buat Pesanan'} · {formatIDR(total)}
                      </>
                    )}
                  </button>
                </footer>
              </form>
            )}

            <aside className="checkout__summary" aria-label={t('Ringkasan pesanan')}>
              <div className="checkout__summary-head">
                <h3>{t('Ringkasan Pesanan')}</h3>
                <span>{t('{n} item', { n: itemCount })}</span>
              </div>

              <ul className="summary-items">
                {items.map((item) => (
                  <li key={item.key || `${item.product.id}-${item.color}-${item.size || ''}`} className="summary-item">
                    <span className="summary-item__media">
                      <img src={item.product.images[0]} alt="" aria-hidden="true" />
                      <span className="summary-item__qty">{item.qty}</span>
                    </span>
                    <span className="summary-item__info">
                      <span className="summary-item__name">{item.product.name}</span>
                      <span className="summary-item__variant">
                        {item.color}
                        {item.size ? ` · ${t('Ukuran')} ${item.size}` : ''}
                      </span>
                    </span>
                    <span className="summary-item__price">{formatIDR(item.product.price * item.qty)}</span>
                  </li>
                ))}
              </ul>

              <div className="summary-totals">
                <div>
                  <span>{t('Subtotal')}</span>
                  <span>{formatIDR(subtotal)}</span>
                </div>
                {discount > 0 ? (
                  <div className="summary-totals__discount">
                    <span>{t('Diskon promo')} · {appliedPromo.code}</span>
                    <span>−{formatIDR(discount)}</span>
                  </div>
                ) : null}
                <div>
                  <span>
                    {t('Pengiriman')} · {courier.label} {shipLabel(shippingOption)}
                    <small>
                      {zone
                        ? `${getShippingEta(shippingOption, zone.id, lang)} · ${packagingKg} kg`
                        : t('Pilih provinsi untuk melihat tarif')}
                    </small>
                  </span>
                  <span>
                    {!zone ? (
                      '—'
                    ) : shippingPayable === 0 ? (
                      <>
                        {shippingCost > 0 ? <s className="summary-totals__strike">{formatIDR(shippingCost)}</s> : null} {t('Gratis')}
                      </>
                    ) : (
                      formatIDR(shippingPayable)
                    )}
                  </span>
                </div>
                {shippingDiscount > 0 ? (
                  <div className="summary-totals__discount">
                    <span>{t('Potongan ongkir')} · {appliedPromo.code}</span>
                    <span>−{formatIDR(shippingDiscount)}</span>
                  </div>
                ) : null}
                <div className="summary-totals__grand">
                  <span>{t('Total')}</span>
                  <strong>{formatIDR(total)}</strong>
                </div>
              </div>
              <p className="summary-freebar">
                {freeThresholdRemaining === 0 ? (
                  <>
                    <CheckCircle2 size={14} strokeWidth={1.9} aria-hidden="true" /> {t('Pesanan ini mendapat')}{' '}
                    <strong>{t('gratis ongkir Reguler')}</strong>.
                  </>
                ) : (
                  <>
                    {t('Tambah')} <strong>{formatIDR(freeThresholdRemaining)}</strong>{' '}
                    {t('lagi untuk gratis ongkir Reguler.')}
                  </>
                )}
              </p>
              <p className="summary-note">{t('Harga sudah termasuk PPN. Retur gratis dalam 30 hari.')}</p>
              <p className="summary-demo">
                <ShieldCheck size={14} strokeWidth={1.7} aria-hidden="true" />
                {t('Pembayaran, Email & WhatsApp disimulasikan — pesanan tercatat di server KANA tanpa transaksi nyata.')}
              </p>
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}
