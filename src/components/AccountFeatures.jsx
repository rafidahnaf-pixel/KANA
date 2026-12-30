import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Gift,
  Heart,
  Info,
  LoaderCircle,
  MapPin,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import CopyButton from './CopyButton'
import { api } from '../lib/api'
import { formatLongDate, getWarrantyInfo } from '../lib/fit'
import { appUrl, copyText } from '../lib/share'
import { formatIDR } from '../lib/utils'
import { getCategoryLabel } from '../data/products'
import { useCatalog } from '../context/CatalogContext'
import { useI18n } from '../context/I18nContext'

/* ══════════════════════════════════════════════════════════════
   Koleksi Saya — Paspor Produk (garansi & keaslian digital)
   ══════════════════════════════════════════════════════════════ */

function PassportMini({ passport }) {
  const { t, isEn } = useI18n()
  const locale = isEn ? 'en-US' : 'id-ID'
  const warranty = getWarrantyInfo(passport, Date.now(), locale)
  const state = warranty.state

  return (
    <li className={`passport-mini passport-mini--${state}`}>
      <div className="passport-mini__media">
        {passport.image ? (
          <img src={passport.image} alt="" aria-hidden="true" loading="lazy" decoding="async" />
        ) : null}
        <span className="passport-mini__seal" aria-hidden="true">
          <ShieldCheck size={15} strokeWidth={1.9} />
        </span>
      </div>
      <div className="passport-mini__body">
        <span className="passport-mini__cat">
          {getCategoryLabel(passport.category, isEn)}
          {passport.color ? ` · ${passport.color}` : ''}
        </span>
        <strong className="passport-mini__name">{passport.productName}</strong>
        <code className="passport-mini__code">{passport.code}</code>
        <span className={`passport-mini__status passport-mini__status--${state}`}>
          {state === 'active' ? t('Garansi aktif · {n} hari lagi', { n: warranty.daysLeft }) : t(warranty.label)}
        </span>
        {state === 'active' ? (
          <span className="passport-mini__meta">{t('Berlaku hingga')} {formatLongDate(passport.warrantyEndsAt, locale)}</span>
        ) : null}
        {state === 'expired' ? (
          <span className="passport-mini__meta">{t('Berakhir')} {formatLongDate(passport.warrantyEndsAt, locale)}</span>
        ) : null}
        {state === 'void' ? (
          <span className="passport-mini__meta">{t(passport.voidReason || warranty.detail)}</span>
        ) : null}
        <a href={`#/paspor/${passport.code}`} className="passport-mini__link">
          {t('Lihat paspor')}
          <ArrowUpRight size={14} strokeWidth={1.9} aria-hidden="true" />
        </a>
      </div>
    </li>
  )
}

export function PassportsSection({ revision = '' }) {
  const { t } = useI18n()
  const [state, setState] = useState({ loading: true, error: '', list: [] })
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    setState((previous) => ({ ...previous, loading: true, error: '' }))
    api
      .get('/api/passports')
      .then((data) => {
        if (active) {
          setState({
            loading: false,
            error: '',
            list: Array.isArray(data?.passports) ? data.passports : [],
          })
        }
      })
      .catch((error) => {
        if (active) {
          setState({
            loading: false,
            error: error?.message || t('Koleksi paspor belum dapat dimuat.'),
            list: [],
          })
        }
      })
    return () => {
      active = false
    }
  }, [reload, revision])

  const { loading, error, list } = state

  return (
    <section id="bagian-paspor" className="account-section" aria-labelledby="passports-title">
      <div className="account-main__head">
        <div>
          <span className="eyebrow eyebrow--plain">{t('Koleksi Saya')}</span>
          <h2 id="passports-title" className="account-main__title">
            {t('Paspor Produk')}
          </h2>
        </div>
        <span className="account-main__count" aria-live="polite">
          {loading ? t('Memuat…') : t('{n} paspor', { n: list.length })}
        </span>
      </div>
      <p className="account-section__lead">
        {t('Setiap unit yang Anda beli memiliki paspor digital dengan kode acak unik — bukti keaslian sekaligus catatan garansi dan panduan perawatan. Bagikan tautannya untuk verifikasi publik tanpa membuka data pribadi Anda.')}
      </p>

      {loading && list.length === 0 ? (
        <div className="account-feature-loading" role="status" aria-live="polite" aria-busy="true">
          <LoaderCircle size={18} strokeWidth={2} className="spin" aria-hidden="true" />
          {t('Memuat paspor produk Anda…')}
        </div>
      ) : error ? (
        <div className="account-inline-alert" role="alert">
          <AlertCircle size={17} strokeWidth={1.9} aria-hidden="true" />
          <span>{t(error)}</span>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setReload((value) => value + 1)}
          >
            {t('Coba Lagi')}
          </button>
        </div>
      ) : list.length === 0 ? (
        <div className="account-empty account-empty--compact">
          <span className="account-empty__icon" aria-hidden="true">
            <ShieldCheck size={26} strokeWidth={1.5} />
          </span>
          <h3>{t('Belum ada paspor produk')}</h3>
          <p>
            {t('Selesaikan pesanan pertama Anda, dan setiap unit yang dibeli akan otomatis menerima paspor digital beserta masa garansinya di sini.')}
          </p>
          <a href="#/shop" className="btn btn--primary btn--sm">
            {t('Mulai Belanja')}
            <ArrowUpRight size={16} strokeWidth={1.8} aria-hidden="true" />
          </a>
        </div>
      ) : (
        <ul className="passport-mini-grid" aria-label={t('Daftar paspor produk Anda')}>
          {list.map((passport) => (
            <PassportMini key={passport.code} passport={passport} />
          ))}
        </ul>
      )}

      <p className="account-disclaimer">
        <Info size={15} strokeWidth={1.8} aria-hidden="true" />
        <span>
          {t('Paspor diterbitkan otomatis untuk setiap unit yang dibeli dan dinonaktifkan bila pesanan dibatalkan. Halaman verifikasi publik di')} <code>#/paspor/&lt;kode&gt;</code> {t('hanya menampilkan produk, warna, tanggal pembelian, dan status garansi.')}
        </span>
      </p>
    </section>
  )
}

/* ══════════════════════════════════════════════════════════════
   Wishlist Hadiah — tautan publik read-only yang bisa dibagikan
   ══════════════════════════════════════════════════════════════ */

export function GiftWishlistSection({ wishlist = [], wishlistProducts = [] }) {
  const { t } = useI18n()
  const catalog = useCatalog()
  const [gift, setGift] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reload, setReload] = useState(0)
  const [form, setForm] = useState({ displayName: '', note: '' })
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [confirm, setConfirm] = useState(null)
  const noticeTimer = useRef(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')
    api
      .get('/api/gift-wishlist')
      .then((data) => {
        if (!active) return
        const next = data?.gift || null
        setGift(next)
        setForm({ displayName: next?.displayName || '', note: next?.note || '' })
        setLoading(false)
      })
      .catch((err) => {
        if (!active) return
        setLoadError(err?.message || t('Wishlist hadiah belum dapat dimuat.'))
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reload])

  useEffect(
    () => () => {
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current)
    },
    [],
  )

  const showNotice = (message) => {
    setNotice(message)
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(''), 5000)
  }

  const localIds = wishlistProducts.map((product) => product.id)
  const giftIds = Array.isArray(gift?.items) ? gift.items : []
  // Di peramban lain (localStorage kosong), tautan yang sudah aktif tetap menyimpan
  // produk pilihannya di server. Tampilkan daftar tersimpan itu alih-alih "0 produk",
  // dan jangan sampai "Perbarui Daftar" menimpa tautan dengan daftar kosong.
  const snapshotProducts = giftIds.map((id) => catalog.getById(id)).filter(Boolean)
  const showingSavedLink =
    Boolean(gift?.enabled) && wishlistProducts.length === 0 && snapshotProducts.length > 0
  const previewProducts = showingSavedLink ? snapshotProducts : wishlistProducts
  const itemIdsForSave = showingSavedLink ? giftIds : localIds
  const unsynced =
    !showingSavedLink &&
    Boolean(gift?.enabled) &&
    (giftIds.length !== localIds.length || giftIds.some((id) => !localIds.includes(id)))
  const flatWishlist = Array.isArray(wishlist) ? wishlist : []
  const missingFromCatalog = flatWishlist.filter((id) => !localIds.includes(id))
  const formUnchanged =
    !gift ||
    (form.displayName.trim() === (gift.displayName || '') && form.note.trim() === (gift.note || ''))

  const save = async (payload, message) => {
    if (busy) return
    setBusy(payload.regenerate ? 'regenerate' : payload.enabled === false ? 'disable' : 'save')
    setError('')
    try {
      const data = await api.put('/api/gift-wishlist', {
        enabled: Boolean(payload.enabled),
        items: itemIdsForSave,
        displayName: form.displayName.trim(),
        note: form.note.trim(),
        regenerate: Boolean(payload.regenerate),
      })
      const next = data.gift
      setGift(next)
      setForm({ displayName: next.displayName || '', note: next.note || '' })
      setConfirm(null)
      showNotice(message)
    } catch (err) {
      setError(err?.message || t('Wishlist hadiah belum dapat disimpan. Silakan coba lagi.'))
    } finally {
      setBusy('')
    }
  }

  const link = gift?.enabled && gift?.token ? appUrl(`/hadiah/${gift.token}`) : ''

  return (
    <section id="bagian-hadiah" className="account-section" aria-labelledby="gift-title">
      <div className="account-main__head">
        <div>
          <span className="eyebrow eyebrow--plain">{t('Berbagi')}</span>
          <h2 id="gift-title" className="account-main__title">
            {t('Wishlist Hadiah')}
          </h2>
        </div>
        <span className={`account-main__count${gift?.enabled ? ' account-main__count--active' : ''}`}>
          {loading ? t('Memuat…') : gift?.enabled ? t('Tautan aktif') : t('Belum aktif')}
        </span>
      </div>
      <p className="account-section__lead">
        {t('Ubah wishlist Anda menjadi tautan hadiah yang bisa dibuka siapa saja — tamu cukup melihat, teman yang masuk sebagai user dapat menekan “Beli untuk Dia” dan produk langsung masuk ke tas mereka. Tautan dapat dinonaktifkan atau dibuat ulang kapan pun.')}
      </p>

      {loading ? (
        <div className="account-feature-loading" role="status" aria-live="polite" aria-busy="true">
          <LoaderCircle size={18} strokeWidth={2} className="spin" aria-hidden="true" />
          {t('Memuat pengaturan wishlist hadiah…')}
        </div>
      ) : loadError ? (
        <div className="account-inline-alert" role="alert">
          <AlertCircle size={17} strokeWidth={1.9} aria-hidden="true" />
          <span>{loadError}</span>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setReload((value) => value + 1)}
          >
            Coba Lagi
          </button>
        </div>
      ) : (
        <div className="gift-panel">
          <div className="gift-panel__preview">
            <div className="gift-panel__preview-head">
              <span className="eyebrow eyebrow--plain">
                {showingSavedLink ? t('Isi Tautan Hadiah') : t('Isi Wishlist Anda')}
              </span>
              <span className="gift-panel__count" aria-live="polite">
                {t('{n} produk', { n: previewProducts.length })}
              </span>
            </div>
            {showingSavedLink ? (
              <p className="gift-panel__hint gift-panel__hint--top">
                <Info size={14} strokeWidth={1.8} aria-hidden="true" />
                {t('Wishlist di peramban ini masih kosong. Daftar di atas adalah produk yang tersimpan pada tautan hadiah Anda di server.')}
              </p>
            ) : null}
            {previewProducts.length === 0 ? (
              <div className="gift-panel__empty">
                <span className="gift-panel__empty-icon" aria-hidden="true">
                  <Heart size={22} strokeWidth={1.5} />
                </span>
                <p>
                  {t('Wishlist Anda masih kosong. Simpan beberapa produk favorit dengan ikon hati, lalu kembali ke sini untuk membagikannya sebagai wishlist hadiah.')}
                </p>
                <a href="#/shop" className="btn btn--outline btn--sm">
                  {t('Jelajahi Koleksi')}
                </a>
              </div>
            ) : (
              <ul className="gift-panel__items" aria-label={t('Produk di wishlist Anda')}>
                {previewProducts.map((product) => (
                  <li key={product.id} className="gift-panel__item">
                    <a href={`#/product/${product.slug}`} className="gift-panel__thumb" tabIndex={-1} aria-hidden="true">
                      <img src={product.images?.[0]} alt="" loading="lazy" decoding="async" />
                    </a>
                    <span className="gift-panel__item-info">
                      <a href={`#/product/${product.slug}`} className="gift-panel__item-name">
                        {product.name}
                      </a>
                      <span className="gift-panel__item-meta">
                        {formatIDR(product.price)}
                        {product.stock <= 0 ? ` · ${t('stok habis')}` : ''}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {missingFromCatalog.length > 0 ? (
              <p className="gift-panel__hint">
                {t('{n} produk di wishlist sudah tidak tersedia di katalog dan tidak disertakan pada tautan hadiah.', { n: missingFromCatalog.length })}
              </p>
            ) : null}
          </div>

          <div className="gift-panel__form">
            <div className="gift-panel__fields">
              <div className="field">
                <label htmlFor="gift-display-name">
                  {t('Nama tampilan')} <span className="field__optional">({t('opsional')})</span>
                </label>
                <input
                  id="gift-display-name"
                  type="text"
                  maxLength={40}
                  placeholder={t('Contoh: Rani')}
                  value={form.displayName}
                  onChange={(event) => setForm((prev) => ({ ...prev, displayName: event.target.value }))}
                  autoComplete="off"
                />
              </div>
              <div className="field">
                <label htmlFor="gift-note">
                  {t('Catatan untuk penerima')} <span className="field__optional">({t('opsional')})</span>
                </label>
                <input
                  id="gift-note"
                  type="text"
                  maxLength={160}
                  placeholder={t('Contoh: Ulang tahunku bulan depan, pilih yang paling kamu suka!')}
                  value={form.note}
                  onChange={(event) => setForm((prev) => ({ ...prev, note: event.target.value }))}
                  autoComplete="off"
                />
              </div>
            </div>

            {error ? (
              <div className="account-inline-alert" role="alert">
                <AlertCircle size={17} strokeWidth={1.9} aria-hidden="true" />
                <span>{t(error)}</span>
              </div>
            ) : null}
            {notice ? (
              <div className="account-inline-alert account-inline-alert--success" role="status">
                <CheckCircle2 size={17} strokeWidth={1.9} aria-hidden="true" />
                <span>{t(notice)}</span>
              </div>
            ) : null}

            {gift?.enabled && link ? (
              <div className="share-box">
                <label className="share-box__label" htmlFor="gift-share-link">
                  {t('Tautan wishlist hadiah Anda')}
                </label>
                <div className="share-box__row">
                  <input
                    id="gift-share-link"
                    className="share-box__input"
                    type="text"
                    readOnly
                    value={link}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <CopyButton
                    value={link}
                    label={t('Salin Tautan')}
                    copiedLabel={t('Tersalin!')}
                    className="btn btn--primary btn--sm share-box__copy"
                    onResult={(ok) => {
                      if (!ok) {
                        setError(t('Tautan tidak dapat disalin otomatis. Salin manual dari kotak tautan di atas.'))
                      }
                    }}
                  />
                </div>
                <div className="share-box__actions">
                  <a href={`#/hadiah/${gift.token}`} className="share-box__preview">
                    {t('Lihat halaman hadiah')}
                    <ArrowUpRight size={14} strokeWidth={1.9} aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    onClick={() => save({ enabled: true }, t('Daftar hadiah diperbarui.'))}
                    disabled={Boolean(busy) || (!unsynced && formUnchanged)}
                  >
                    {busy === 'save' ? (
                      <LoaderCircle size={15} strokeWidth={2} className="spin" aria-hidden="true" />
                    ) : (
                      <RefreshCw size={15} strokeWidth={1.9} aria-hidden="true" />
                    )}
                    {t('Perbarui Daftar')}
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => setConfirm(confirm === 'regenerate' ? null : 'regenerate')}
                    disabled={Boolean(busy)}
                  >
                    {t('Buat Tautan Baru')}
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm share-box__danger"
                    onClick={() => setConfirm(confirm === 'disable' ? null : 'disable')}
                    disabled={Boolean(busy)}
                  >
                    {t('Nonaktifkan')}
                  </button>
                </div>
                {unsynced ? (
                  <p className="share-box__hint" role="status">
                    <Info size={14} strokeWidth={1.8} aria-hidden="true" />
                    {t('Isi wishlist berubah sejak tautan dibuat — tekan')} <strong>{t('Perbarui Daftar')}</strong> {t('agar halaman hadiah mengikuti wishlist terbaru.')}
                  </p>
                ) : null}
                {confirm === 'regenerate' ? (
                  <div className="share-confirm" role="alertdialog" aria-label={t('Konfirmasi buat tautan baru')}>
                    <p>{t('Tautan lama akan langsung tidak berlaku. Buat tautan hadiah baru?')}</p>
                    <div className="share-confirm__actions">
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        onClick={() => save({ enabled: true, regenerate: true }, t('Tautan hadiah baru dibuat. Tautan lama sudah tidak berlaku.'))}
                        disabled={Boolean(busy)}
                      >
                        {busy === 'regenerate' ? t('Membuat…') : t('Ya, Buat Tautan Baru')}
                      </button>
                      <button type="button" className="btn btn--ghost btn--sm" onClick={() => setConfirm(null)}>
                        {t('Batal')}
                      </button>
                    </div>
                  </div>
                ) : null}
                {confirm === 'disable' ? (
                  <div className="share-confirm" role="alertdialog" aria-label={t('Konfirmasi nonaktifkan tautan')}>
                    <p>{t('Tautan hadiah akan langsung tidak dapat dibuka oleh siapa pun.')}</p>
                    <div className="share-confirm__actions">
                      <button
                        type="button"
                        className="btn btn--danger btn--sm"
                        onClick={() => save({ enabled: false }, t('Tautan hadiah dinonaktifkan.'))}
                        disabled={Boolean(busy)}
                      >
                        {busy === 'disable' ? t('Menonaktifkan…') : t('Ya, Nonaktifkan')}
                      </button>
                      <button type="button" className="btn btn--ghost btn--sm" onClick={() => setConfirm(null)}>
                        {t('Batal')}
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="gift-panel__activate">
                <p className="gift-panel__hint">
                  {wishlistProducts.length === 0
                    ? t('Tambahkan minimal satu produk ke wishlist untuk mengaktifkan tautan hadiah.')
                    : t('Tautan dibuat dari kode acak yang sulit ditebak dan hanya dapat dibuka lewat alamat di atas.')}
                </p>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => save({ enabled: true }, t('Wishlist hadiah aktif! Bagikan tautannya kepada teman Anda.'))}
                  disabled={Boolean(busy) || wishlistProducts.length === 0}
                >
                  {busy === 'save' ? (
                    <LoaderCircle size={16} strokeWidth={2} className="spin" aria-hidden="true" />
                  ) : (
                    <Gift size={17} strokeWidth={1.8} aria-hidden="true" />
                  )}
                  {gift?.token || gift?.updatedAt ? t('Aktifkan Kembali Wishlist Hadiah') : t('Aktifkan Wishlist Hadiah')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

/* ══════════════════════════════════════════════════════════════
   Profil Ukuran + Alamat Pengiriman Tersimpan
   ══════════════════════════════════════════════════════════════ */

const EMPTY_SIZE_FORM = { wristCm: '', ringSize: '', faceWidthMm: '' }

function toFormValue(value) {
  return value === null || value === undefined ? '' : String(value)
}

function toPayloadValue(value) {
  const text = String(value ?? '').trim().replace(',', '.')
  if (text === '') return null
  return Number(text)
}

export function ProfileSection({ sizes, sizesLoading = false, savedAddress, onSaveSizes, onClearAddress }) {
  const { t, isEn } = useI18n()
  const locale = isEn ? 'en-US' : 'id-ID'
  const [form, setForm] = useState(EMPTY_SIZE_FORM)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const [addressError, setAddressError] = useState('')
  const [addressNotice, setAddressNotice] = useState('')
  const dirtyRef = useRef(false)

  useEffect(() => {
    if (dirtyRef.current) return
    setForm({
      wristCm: toFormValue(sizes?.wristCm),
      ringSize: toFormValue(sizes?.ringSize),
      faceWidthMm: toFormValue(sizes?.faceWidthMm),
    })
  }, [sizes?.wristCm, sizes?.ringSize, sizes?.faceWidthMm, sizes?.updatedAt])

  const handleChange = (event) => {
    const { name, value } = event.target
    dirtyRef.current = true
    setForm((previous) => ({ ...previous, [name]: value }))
    setNotice('')
    if (errors[name]) {
      setErrors((previous) => {
        const next = { ...previous }
        delete next[name]
        return next
      })
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (busy) return
    setBusy('sizes')
    setError('')
    setNotice('')
    const payload = {
      wristCm: toPayloadValue(form.wristCm),
      ringSize: toPayloadValue(form.ringSize),
      faceWidthMm: toPayloadValue(form.faceWidthMm),
    }
    const result = await onSaveSizes(payload)
    setBusy('')
    if (!result?.ok) {
      setErrors(result?.errors && typeof result.errors === 'object' ? result.errors : {})
      setError(result?.error || t('Profil ukuran belum dapat disimpan. Silakan coba lagi.'))
      return
    }
    dirtyRef.current = false
    setErrors({})
    setForm({
      wristCm: toFormValue(result.sizes?.wristCm),
      ringSize: toFormValue(result.sizes?.ringSize),
      faceWidthMm: toFormValue(result.sizes?.faceWidthMm),
    })
    setNotice(t('Profil ukuran tersimpan. Panduan ukuran di halaman produk kini menyesuaikan ukuran Anda.'))
  }

  const handleClearAddress = async () => {
    if (busy || !onClearAddress) return
    setBusy('address')
    setAddressError('')
    setAddressNotice('')
    const result = await onClearAddress()
    setBusy('')
    if (!result?.ok) {
      setAddressError(result?.error || t('Alamat tersimpan belum dapat dihapus.'))
      return
    }
    setAddressNotice(t('Alamat tersimpan dihapus.'))
  }

  const sizeFields = [
    { name: 'wristCm', label: t('Lingkar pergelangan tangan'), unit: 'cm', hint: t('12–24 cm · untuk kecocokan jam tangan'), placeholder: '16', step: '0.1', min: 12, max: 24 },
    { name: 'ringSize', label: t('Ukuran cincin'), unit: 'US', hint: t('4–14 · untuk ketersediaan ukuran cincin'), placeholder: '7', step: '0.5', min: 4, max: 14 },
    { name: 'faceWidthMm', label: t('Lebar wajah'), unit: 'mm', hint: t('110–180 mm · untuk proporsi kacamata'), placeholder: '135', step: '1', min: 110, max: 180 },
  ]

  return (
    <section id="bagian-ukuran" className="account-section" aria-labelledby="sizes-title">
      <div className="account-main__head">
        <div>
          <span className="eyebrow eyebrow--plain">{t('Ukuran & Pengiriman')}</span>
          <h2 id="sizes-title" className="account-main__title">
            {t('Profil Ukuran')}
          </h2>
        </div>
        <span className="account-main__count">{sizesLoading ? t('Memuat…') : t('Opsional')}</span>
      </div>
      <p className="account-section__lead">
        {t('Simpan ukuran Anda sekali, lalu halaman produk akan menunjukkan panduan “cocok untuk ukuran Anda”. Isi yang Anda ketahui saja — kolom lain boleh dikosongkan.')}
      </p>

      <form className="profile-form" onSubmit={handleSubmit} noValidate>
        <div className="profile-form__grid">
          {sizeFields.map((field) => (
            <div key={field.name} className={`field${errors[field.name] ? ' has-error' : ''}`}>
              <label htmlFor={`sizes-${field.name}`}>
                {field.label} <span className="field__optional">({field.unit})</span>
              </label>
              <div className="profile-form__input-wrap">
                <input
                  id={`sizes-${field.name}`}
                  name={field.name}
                  type="number"
                  inputMode="decimal"
                  step={field.step}
                  min={field.min}
                  max={field.max}
                  placeholder={field.placeholder}
                  value={form[field.name]}
                  onChange={handleChange}
                  aria-invalid={Boolean(errors[field.name])}
                  aria-describedby={
                    errors[field.name]
                      ? `sizes-${field.name}-error`
                      : `sizes-${field.name}-hint`
                  }
                />
                <span className="profile-form__unit" aria-hidden="true">
                  {field.unit}
                </span>
              </div>
              {errors[field.name] ? (
                <p className="field__error" id={`sizes-${field.name}-error`} role="alert">
                  {t(errors[field.name])}
                </p>
              ) : (
                <p className="profile-form__hint" id={`sizes-${field.name}-hint`}>
                  {field.hint}
                </p>
              )}
            </div>
          ))}
        </div>

        {error ? (
          <div className="account-inline-alert" role="alert">
            <AlertCircle size={17} strokeWidth={1.9} aria-hidden="true" />
            <span>{t(error)}</span>
          </div>
        ) : null}
        {notice ? (
          <div className="account-inline-alert account-inline-alert--success" role="status">
            <CheckCircle2 size={17} strokeWidth={1.9} aria-hidden="true" />
            <span>{t(notice)}</span>
          </div>
        ) : null}

        <div className="profile-form__actions">
          <button type="submit" className="btn btn--primary" disabled={Boolean(busy)}>
            {busy === 'sizes' ? (
              <LoaderCircle size={16} strokeWidth={2} className="spin" aria-hidden="true" />
            ) : (
              <Sparkles size={16} strokeWidth={1.8} aria-hidden="true" />
            )}
            {busy === 'sizes' ? t('Menyimpan…') : t('Simpan Profil Ukuran')}
          </button>
          <span className="profile-form__note">
            {t('Ukuran hanya dipakai untuk panduan di peramban — tidak pernah ditampilkan ke pengguna lain.')}
          </span>
        </div>
      </form>

      <div className="profile-address">
        <div className="profile-address__head">
          <h3 className="profile-address__title">
            <MapPin size={16} strokeWidth={1.8} aria-hidden="true" />
            {t('Alamat Pengiriman Tersimpan')}
          </h3>
          {savedAddress?.complete && onClearAddress ? (
            <button
              type="button"
              className="btn btn--ghost btn--sm profile-address__clear"
              onClick={handleClearAddress}
              disabled={Boolean(busy)}
            >
              {busy === 'address' ? (
                <LoaderCircle size={15} strokeWidth={2} className="spin" aria-hidden="true" />
              ) : (
                <Trash2 size={15} strokeWidth={1.8} aria-hidden="true" />
              )}
              {t('Hapus Alamat')}
            </button>
          ) : null}
        </div>
        {savedAddress?.complete ? (
          <>
            <address className="profile-address__body">
              <strong>{savedAddress.fullName}</strong> · {savedAddress.phone}
              <br />
              {savedAddress.address}
              <br />
              {savedAddress.city}, {savedAddress.province} {savedAddress.postalCode}
            </address>
            <p className="profile-address__meta">
              <CalendarDays size={14} strokeWidth={1.8} aria-hidden="true" />
              {savedAddress.updatedAt
                ? t('Disimpan {date} — otomatis terisi saat checkout.', { date: formatLongDate(savedAddress.updatedAt, locale) })
                : t('Otomatis terisi saat checkout.')}
            </p>
          </>
        ) : (
          <p className="profile-address__empty">
            {t('Belum ada alamat tersimpan. Saat checkout, centang')} <strong>{t('“Simpan alamat ini”')}</strong> {t('agar pesanan berikutnya terisi otomatis.')}
          </p>
        )}
        {addressError ? (
          <div className="account-inline-alert" role="alert">
            <AlertCircle size={17} strokeWidth={1.9} aria-hidden="true" />
            <span>{t(addressError)}</span>
          </div>
        ) : null}
        {addressNotice ? (
          <div className="account-inline-alert account-inline-alert--success" role="status">
            <CheckCircle2 size={17} strokeWidth={1.9} aria-hidden="true" />
            <span>{t(addressNotice)}</span>
          </div>
        ) : null}
      </div>
    </section>
  )
}

/* ══════════════════════════════════════════════════════════════
   Tautan lacak pesanan publik pada setiap kartu pesanan
   ══════════════════════════════════════════════════════════════ */

export function OrderShare({ order, onShareOrder, onNotify }) {
  const { t } = useI18n()
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(null)
  const share = order.share || { enabled: false, token: null }
  const link = share.enabled && share.token ? appUrl(`/lacak/${share.token}`) : ''

  const run = async (payload) => {
    if (busy) return
    setBusy(payload.regenerate ? 'regenerate' : payload.enabled ? 'enable' : 'disable')
    setError('')
    const result = await onShareOrder(order.id, payload)
    setBusy('')
    setConfirm(null)
    if (!result?.ok) {
      setError(result?.error || t('Tautan lacak tidak dapat diperbarui. Silakan coba lagi.'))
      return
    }
    if (payload.enabled) {
      const token = result.order?.share?.token
      const url = token ? appUrl(`/lacak/${token}`) : ''
      const copied = url ? await copyText(url) : false
      if (payload.regenerate) {
        onNotify?.(
          copied
            ? t('Tautan lacak baru untuk {id} dibuat & disalin. Tautan lama tidak berlaku.', { id: order.id })
            : t('Tautan lacak baru untuk {id} dibuat. Salin tautan di kartu pesanan.', { id: order.id }),
        )
      } else {
        onNotify?.(
          copied
            ? t('Tautan lacak untuk {id} dibuat & disalin.', { id: order.id })
            : t('Tautan lacak untuk {id} dibuat. Salin tautan di kartu pesanan.', { id: order.id }),
        )
      }
    } else {
      onNotify?.(t('Tautan lacak pesanan {id} dinonaktifkan.', { id: order.id }))
    }
  }

  return (
    <div className="order-share">
      {share.enabled && link ? (
        <>
          <div className="order-share__row">
            <label className="sr-only" htmlFor={`share-link-${order.id}`}>
              {t('Tautan lacak publik pesanan {id}', { id: order.id })}
            </label>
            <Share2 size={16} strokeWidth={1.8} aria-hidden="true" className="order-share__icon" />
            <input
              id={`share-link-${order.id}`}
              className="order-share__input"
              type="text"
              readOnly
              value={link}
              onFocus={(event) => event.currentTarget.select()}
            />
            <CopyButton
              value={link}
              label={t('Salin')}
              copiedLabel={t('Tersalin')}
              className="btn btn--outline btn--sm order-share__copy"
              onResult={(ok) => {
                if (!ok) {
                  onNotify?.(t('Tautan tidak dapat disalin otomatis. Salin manual dari kotak tautan.'), {
                    duration: 5000,
                  })
                }
              }}
            />
          </div>
          <div className="order-share__actions">
            <a
              href={`#/lacak/${share.token}`}
              target="_blank"
              rel="noreferrer"
              className="order-share__preview"
            >
              {t('Pratinjau halaman lacak')}
              <ArrowUpRight size={14} strokeWidth={1.9} aria-hidden="true" />
            </a>
            <span className="order-share__spacer" />
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setConfirm(confirm === 'regenerate' ? null : 'regenerate')}
              disabled={Boolean(busy)}
            >
              {t('Buat Ulang Tautan')}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm order-share__danger"
              onClick={() => setConfirm(confirm === 'disable' ? null : 'disable')}
              disabled={Boolean(busy)}
            >
              {t('Nonaktifkan')}
            </button>
          </div>
          {confirm ? (
            <div className="share-confirm" role="alertdialog" aria-label={t('Konfirmasi tautan lacak')}>
              <p>
                {confirm === 'regenerate'
                  ? t('Tautan lama akan langsung tidak berlaku. Buat tautan lacak baru?')
                  : t('Tautan lacak akan langsung tidak dapat dibuka oleh siapa pun.')}
              </p>
              <div className="share-confirm__actions">
                {confirm === 'regenerate' ? (
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => run({ enabled: true, regenerate: true })}
                    disabled={Boolean(busy)}
                  >
                    {busy === 'regenerate' ? t('Membuat…') : t('Ya, Buat Ulang')}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    onClick={() => run({ enabled: false })}
                    disabled={Boolean(busy)}
                  >
                    {busy === 'disable' ? t('Menonaktifkan…') : t('Ya, Nonaktifkan')}
                  </button>
                )}
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setConfirm(null)}>
                  {t('Batal')}
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <div className="order-share__enable-row">
          <button
            type="button"
            className="btn btn--outline btn--sm order-share__enable"
            onClick={() => run({ enabled: true })}
            disabled={Boolean(busy)}
          >
            {busy === 'enable' ? (
              <LoaderCircle size={15} strokeWidth={2} className="spin" aria-hidden="true" />
            ) : (
              <Share2 size={15} strokeWidth={1.8} aria-hidden="true" />
            )}
            {busy === 'enable' ? t('Membuat tautan…') : t('Bagikan Status Pesanan')}
          </button>
          <span className="order-share__note">
            {t('Tautan publik hanya menampilkan nomor, status, estimasi tiba, kurir, dan riwayat status.')}
          </span>
        </div>
      )}
      {error ? (
        <p className="order-share__error" role="alert">
          <AlertCircle size={15} strokeWidth={1.9} aria-hidden="true" />
          {t(error)}
        </p>
      ) : null}
    </div>
  )
}
