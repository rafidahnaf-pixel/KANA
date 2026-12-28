import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  CreditCard,
  Landmark,
  LoaderCircle,
  Lock,
  LogIn,
  QrCode,
  ShieldCheck,
  Truck,
  X,
  Zap,
} from 'lucide-react'
import QrisPayment from './QrisPayment'
import { PAYMENT_METHODS, PROVINCES, SHIPPING_OPTIONS } from '../data/content'
import { FREE_SHIPPING_THRESHOLD } from '../data/products'
import { api } from '../lib/api'
import { classNames, formatIDR } from '../lib/utils'
import { useEscape, useFocusTrap } from '../hooks'

const ADDRESS_TOUCH_FIELDS = new Set(['phone', 'address', 'city', 'province', 'postalCode'])

const SHIPPING_ICONS = { reguler: Truck, ekspres: Zap, prioritas: Clock3 }
const PAYMENT_ICONS = { bca: Landmark, qris: QrCode, card: CreditCard }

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
  return (
    <div className={classNames('field', error && 'has-error', className)}>
      <label htmlFor={id}>
        {label}
        {optional ? <span className="field__optional"> (opsional)</span> : null}
      </label>
      {children}
      {error ? (
        <p className="field__error" id={`${id}-error`} role="alert">
          {error}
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
  const [paymentId, setPaymentId] = useState('bca')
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

  const shippingOption = SHIPPING_OPTIONS.find((option) => option.id === shippingId) || SHIPPING_OPTIONS[0]
  const shippingCost = shippingOption.cost(subtotal, FREE_SHIPPING_THRESHOLD)
  const total = subtotal + shippingCost
  const itemCount = items.reduce((sum, item) => sum + item.qty, 0)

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
      shippingId,
      paymentId,
      isGift,
      giftNote: giftNote.trim(),
      items: items.map((item) => ({
        productId: item.product.id,
        color: item.color,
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

    // Galat validasi alamat dari server: kembali ke langkah pengiriman dan tandai isiannya.
    const fieldErrors = result?.errors && typeof result.errors === 'object' ? result.errors : null
    if (fieldErrors && Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors)
      setSubmitError(result.error || 'Periksa kembali data pengiriman Anda.')
      setStep('shipping')
      // Fokus ke kolom bermasalah pertama diatur oleh efek perpindahan langkah.
      return
    }
    setSubmitError(result?.error || 'Pesanan tidak dapat dibuat. Silakan coba lagi.')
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

          <ol className="checkout__steps" aria-label="Tahap checkout">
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
                <span className="checkout__step-label">{item.label}</span>
              </li>
            ))}
          </ol>

          <button type="button" className="overlay-close" onClick={onClose} aria-label="Tutup checkout">
            <X size={21} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </header>

        {step === 'success' && order ? (
          <div key="success" className="checkout__success">
            <span className="checkout__success-icon" aria-hidden="true">
              <Check size={30} strokeWidth={2} />
            </span>
            <span className="eyebrow">Pesanan Dikonfirmasi</span>
            <h3 id="checkout-success-title" tabIndex={-1}>
              Terima kasih, {order.customer.fullName.split(' ')[0]}!
            </h3>
            <p className="checkout__success-lead">
              Pesanan <strong>{order.id}</strong> sudah tercatat di server KANA dan kini berstatus{' '}
              <strong>Diproses</strong>. Pantau perkembangannya di halaman Akun Saya — Admin akan
              memperbarui status saat pesanan dikemas, dikirim, hingga selesai. Paspor produk digital
              untuk setiap unit juga sudah terbit di Koleksi Saya.
            </p>

            <div className="checkout__success-card">
              <div className="checkout__success-info">
                <div>
                  <span>Nomor pesanan</span>
                  <strong>{order.id}</strong>
                </div>
                <div>
                  <span>Metode pembayaran</span>
                  <strong>{order.paymentLabel}</strong>
                </div>
                <div>
                  <span>Pengiriman</span>
                  <strong>
                    {order.shippingLabel} · {order.shippingEta}
                  </strong>
                </div>
                <div>
                  <span>Estimasi tiba</span>
                  <strong>{order.estimatedDelivery}</strong>
                </div>
                <div className="checkout__success-info--wide">
                  <span>Dikirim ke</span>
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
                      <span className="summary-item__variant">{item.color}</span>
                    </span>
                    <span className="summary-item__price">{formatIDR(item.price * item.qty)}</span>
                  </li>
                ))}
              </ul>

              <div className="summary-totals">
                <div>
                  <span>Subtotal ({order.itemCount} item)</span>
                  <span>{formatIDR(order.subtotal)}</span>
                </div>
                <div>
                  <span>Pengiriman</span>
                  <span>{order.shippingCost === 0 ? 'Gratis' : formatIDR(order.shippingCost)}</span>
                </div>
                <div className="summary-totals__grand">
                  <span>Total</span>
                  <strong>{formatIDR(order.total)}</strong>
                </div>
              </div>
            </div>

            <p className="checkout__demo-note">
              <ShieldCheck size={15} strokeWidth={1.7} aria-hidden="true" />
              {order.paymentId === 'qris'
                ? 'Pembayaran masih simulasi — QRIS tidak nyata dan tidak ada transaksi yang diproses. Pesanan tercatat di backend KANA untuk diproses Admin, tetapi tidak ada produk fisik yang dikirim.'
                : 'Pembayaran masih simulasi — tidak ada transaksi nyata yang diproses. Pesanan tercatat di backend KANA untuk diproses Admin, tetapi tidak ada produk fisik yang dikirim.'}
            </p>

            <div className="checkout__success-actions">
              <button type="button" className="btn btn--primary btn--lg" onClick={onContinueShopping}>
                Lanjut Belanja
                <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </button>
              <a href="#/akun" className="btn btn--outline btn--lg" onClick={onClose}>
                <LogIn size={18} strokeWidth={1.8} aria-hidden="true" />
                Lihat Pesanan Saya
              </a>
              <button type="button" className="btn btn--ghost btn--lg" onClick={onClose}>
                Tutup
              </button>
            </div>
          </div>
        ) : (
          <div key="steps" className="checkout__grid">
            {step === 'shipping' ? (
              <form className="checkout__left" onSubmit={handleShippingSubmit} noValidate>
                <div className="checkout__body">
                  <div className="checkout__heading">
                    <h3>Informasi Pengiriman</h3>
                    <p>
                      {user
                        ? 'Nama dan kontak diisi otomatis dari akun Anda — masih bisa diubah bila penerima berbeda.'
                        : 'Lengkapi data penerima. Kami hanya menggunakan data ini untuk memproses pesanan Anda.'}
                    </p>
                  </div>
                  {submitError ? (
                    <div className="auth-alert checkout__submit-error" id="checkout-submit-error" role="alert">
                      <AlertCircle size={18} strokeWidth={1.9} aria-hidden="true" />
                      <span>{submitError}</span>
                    </div>
                  ) : null}

                  {user ? (
                    <p className="checkout__prefill">
                      <ShieldCheck size={15} strokeWidth={1.8} aria-hidden="true" />
                      <span>
                        Terisi dari akun <strong>{user.email}</strong>
                        {savedComplete ? ' dan alamat pengiriman tersimpan' : ''} — masih bisa diubah
                        bila penerima berbeda.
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
                        placeholder="Contoh: Nadya Prameswari"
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
                        placeholder="Nama jalan, nomor rumah, RT/RW, kelurahan, kecamatan"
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
                        placeholder="Contoh: Jakarta Selatan"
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
                          <option value="">Pilih provinsi</option>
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
                        placeholder="Contoh: titip ke resepsionis lantai 3"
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
                          <strong>{savedComplete ? 'Perbarui alamat tersimpan' : 'Simpan alamat ini'}</strong>
                          <span>
                            Dipakai otomatis pada checkout berikutnya. Bisa dihapus kapan pun dari
                            halaman Akun.
                          </span>
                        </span>
                      </label>
                    </div>
                  </div>

                  <fieldset className="checkout__group">
                    <legend>Pilih pengiriman</legend>
                    <div className="option-cards">
                      {SHIPPING_OPTIONS.map((option) => {
                        const Icon = SHIPPING_ICONS[option.id] || Truck
                        const cost = option.cost(subtotal, FREE_SHIPPING_THRESHOLD)
                        const active = shippingId === option.id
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
                                {option.label}
                                <span className="option-card__eta">{option.eta}</span>
                              </span>
                              <span className="option-card__desc">{option.desc}</span>
                            </span>
                            <span className="option-card__price">{cost === 0 ? 'Gratis' : formatIDR(cost)}</span>
                          </label>
                        )
                      })}
                    </div>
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
                        <strong>Kirim sebagai hadiah</strong>
                        <span>Sembunyikan harga pada struk dan sertakan kartu ucapan kosong. Gratis.</span>
                      </span>
                    </label>
                    {isGift ? (
                      <div className="field checkout__gift-note">
                        <label htmlFor="checkout-giftNote">
                          Pesan pada kartu ucapan <span className="field__optional">(opsional)</span>
                        </label>
                        <textarea
                          id="checkout-giftNote"
                          rows={2}
                          maxLength={160}
                          placeholder="Contoh: Selamat ulang tahun, semoga suka!"
                          value={giftNote}
                          onChange={(event) => setGiftNote(event.target.value)}
                        />
                      </div>
                    ) : null}
                  </div>
                </div>

                <footer className="checkout__foot">
                  <span className="checkout__foot-note">Langkah 1 dari 2 · Data Anda aman bersama kami</span>
                  <button type="submit" className="btn btn--primary btn--lg">
                    Lanjut ke Pembayaran
                    <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                </footer>
              </form>
            ) : (
              <form className="checkout__left" onSubmit={handlePlaceOrder} noValidate>
                <div className="checkout__body">
                  <div className="checkout__heading checkout__heading--row">
                    <div>
                      <h3>Metode Pembayaran</h3>
                      <p>Pilih cara pembayaran yang paling nyaman untuk Anda.</p>
                    </div>
                    <button type="button" className="link-arrow link-arrow--small" onClick={() => setStep('shipping')}>
                      <ArrowLeft size={15} strokeWidth={1.8} aria-hidden="true" />
                      Ubah pengiriman
                    </button>
                  </div>

                  <div className="checkout__recap">
                    <div>
                      <span className="checkout__recap-label">Dikirim ke</span>
                      <strong>{form.fullName.trim()}</strong>
                      <p>
                        {form.address.trim()}, {form.city.trim()}, {form.province} {form.postalCode.trim()}
                      </p>
                      <p>
                        {form.email.trim()} · {form.phone.trim()}
                      </p>
                    </div>
                    <div>
                      <span className="checkout__recap-label">Metode pengiriman</span>
                      <strong>
                        {shippingOption.label} · {shippingOption.eta}
                      </strong>
                      <p>{shippingOption.desc}</p>
                      {isGift ? <p className="checkout__recap-gift">Dikirim sebagai hadiah</p> : null}
                    </div>
                  </div>

                  <fieldset className="checkout__group">
                    <legend>Pilih pembayaran</legend>
                    <div className="option-cards">
                      {PAYMENT_METHODS.map((method) => {
                        const Icon = PAYMENT_ICONS[method.id] || CreditCard
                        const active = paymentId === method.id
                        return (
                          <label key={method.id} className={classNames('option-card', active && 'is-active')}>
                            <input
                              id={`pay-${method.id}`}
                              type="radio"
                              name="payment"
                              value={method.id}
                              checked={active}
                              onChange={() => setPaymentId(method.id)}
                            />
                            <span className="option-card__icon" aria-hidden="true">
                              <Icon size={19} strokeWidth={1.6} />
                            </span>
                            <span className="option-card__text">
                              <span className="option-card__title">{method.label}</span>
                              <span className="option-card__desc">{method.desc}</span>
                            </span>
                            <span className="option-card__radio" aria-hidden="true" />
                          </label>
                        )
                      })}
                    </div>
                  </fieldset>

                  {paymentId === 'qris' ? <QrisPayment amount={total} /> : null}

                  <div className="checkout__secure">
                    <ShieldCheck size={19} strokeWidth={1.6} aria-hidden="true" />
                    <p>
                      <strong>Data pembayaran Anda terlindungi.</strong> Simulasi ini tidak meminta
                      atau menyimpan nomor kartu. Pada toko produksi, Anda akan diarahkan ke halaman
                      aman bank atau penyedia pembayaran untuk menyelesaikan transaksi.
                    </p>
                  </div>

                  <p className="checkout__demo-note checkout__demo-note--inline">
                    {paymentId === 'qris'
                      ? 'Mode simulasi: QRIS di atas hanya tampilan dan tidak terhubung ke penyedia pembayaran mana pun. Saat Anda menekan Buat Pesanan, pesanan dicatat di server KANA tanpa pembayaran nyata.'
                      : 'Mode simulasi: tidak ada pembayaran nyata. Saat Anda menekan Buat Pesanan, pesanan dicatat di server KANA dan siap diproses Admin.'}
                  </p>

                  {submitError ? (
                    <div className="auth-alert checkout__submit-error" role="alert">
                      <AlertCircle size={18} strokeWidth={1.9} aria-hidden="true" />
                      <span>{submitError}</span>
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
                    Kembali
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
                        Memproses Pesanan…
                      </>
                    ) : (
                      <>Buat Pesanan · {formatIDR(total)}</>
                    )}
                  </button>
                </footer>
              </form>
            )}

            <aside className="checkout__summary" aria-label="Ringkasan pesanan">
              <div className="checkout__summary-head">
                <h3>Ringkasan Pesanan</h3>
                <span>{itemCount} item</span>
              </div>

              <ul className="summary-items">
                {items.map((item) => (
                  <li key={`${item.product.id}-${item.color}`} className="summary-item">
                    <span className="summary-item__media">
                      <img src={item.product.images[0]} alt="" aria-hidden="true" />
                      <span className="summary-item__qty">{item.qty}</span>
                    </span>
                    <span className="summary-item__info">
                      <span className="summary-item__name">{item.product.name}</span>
                      <span className="summary-item__variant">{item.color}</span>
                    </span>
                    <span className="summary-item__price">{formatIDR(item.product.price * item.qty)}</span>
                  </li>
                ))}
              </ul>

              <div className="summary-totals">
                <div>
                  <span>Subtotal</span>
                  <span>{formatIDR(subtotal)}</span>
                </div>
                <div>
                  <span>
                    Pengiriman · {shippingOption.label}
                    <small>{shippingOption.eta}</small>
                  </span>
                  <span>{shippingCost === 0 ? 'Gratis' : formatIDR(shippingCost)}</span>
                </div>
                <div className="summary-totals__grand">
                  <span>Total</span>
                  <strong>{formatIDR(total)}</strong>
                </div>
              </div>
              <p className="summary-note">Harga sudah termasuk PPN. Retur gratis dalam 30 hari.</p>
              <p className="summary-demo">
                <ShieldCheck size={14} strokeWidth={1.7} aria-hidden="true" />
                Pembayaran disimulasikan — pesanan tercatat di server KANA tanpa transaksi nyata.
              </p>
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}
