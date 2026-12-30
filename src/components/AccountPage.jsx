import { useEffect, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Gift,
  Info,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Mail,
  Package,
  Phone,
  RefreshCw,
  Ruler,
  ShieldCheck,
  Sparkles,
  Truck,
  XCircle,
} from 'lucide-react'
import ConfirmDialog from './ConfirmDialog'
import {
  GiftWishlistSection,
  OrderShare,
  PassportsSection,
  ProfileSection,
} from './AccountFeatures'
import { navigate } from '../hooks'
import {
  canUserCancelOrder,
  formatOrderDateTime,
  getOrderStatusMeta,
  localizeLongDate,
} from '../lib/orders'
import { classNames, formatDateID, formatIDR } from '../lib/utils'
import { api } from '../lib/api'
import { getPaymentMethod } from '../data/shipping'
import { useI18n } from '../context/I18nContext'

const PAYMENT_STATUS_LABELS = {
  paid: 'Lunas',
  pending: 'Menunggu pembayaran',
  cod: 'Bayar di tempat',
  refunded: 'Dana dikembalikan',
}

function paymentStatusLabel(status, t) {
  return t(PAYMENT_STATUS_LABELS[status] || PAYMENT_STATUS_LABELS.pending)
}

const STATUS_ICONS = {
  processing: Clock3,
  packed: Package,
  shipped: Truck,
  completed: CheckCircle2,
  cancelled: XCircle,
}

function getInitials(name) {
  return String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

const SECTION_LINKS = [
  { key: 'pesanan', label: 'Pesanan', icon: Package, href: '#/akun?bagian=pesanan' },
  { key: 'paspor', label: 'Paspor Produk', icon: BadgeCheck, href: '#/akun?bagian=paspor' },
  { key: 'ukuran', label: 'Profil Ukuran', icon: Ruler, href: '#/akun?bagian=ukuran' },
  { key: 'hadiah', label: 'Wishlist Hadiah', icon: Gift, href: '#/akun?bagian=hadiah' },
  { key: 'notifikasi', label: 'Email & WhatsApp', icon: Mail, href: '#/akun?bagian=notifikasi' },
]

/* Kotak keluar Email & WhatsApp (simulasi): bukti pesan yang akan dikirim untuk tiap tahap pesanan. */
function OutboxSection({ revision = '' }) {
  const { t, isEn } = useI18n()
  const [state, setState] = useState({ loading: true, error: '', messages: [] })
  const [openId, setOpenId] = useState(null)

  useEffect(() => {
    let active = true
    setState((previous) => ({ ...previous, loading: true, error: '' }))
    api
      .get('/api/outbox')
      .then((data) => {
        if (!active) return
        setState({ loading: false, error: '', messages: Array.isArray(data?.messages) ? data.messages : [] })
      })
      .catch((error) => {
        if (!active) return
        setState({ loading: false, error: error.message || t('Riwayat pesan belum dapat dimuat.'), messages: [] })
      })
    return () => {
      active = false
    }
  }, [revision])

  const { loading, error, messages } = state

  return (
    <section id="bagian-notifikasi" className="account-section account-outbox" aria-labelledby="outbox-title">
      <div className="account-main__head">
        <div>
          <span className="eyebrow eyebrow--plain">{t('Notifikasi')}</span>
          <h2 id="outbox-title" className="account-main__title">
            {isEn ? (
              <>
                Your <em>Email &amp; WhatsApp.</em>
              </>
            ) : (
              <>
                Email &amp; WhatsApp <em>Anda.</em>
              </>
            )}
          </h2>
        </div>
        <span className="account-main__count" aria-live="polite">
          {loading
            ? t('Memuat…')
            : isEn
              ? `${messages.length} messages`
              : `${messages.length} pesan`}
        </span>
      </div>
      <p className="account-section__lead">
        {t('Setiap pesanan baru, pembayaran diterima, dan perubahan status juga dikirim sebagai Email dan WhatsApp. Pada demo ini pengiriman disimulasikan: pesan tidak benar-benar dikirim, melainkan tercatat di kotak keluar berikut.')}
      </p>

      {loading && messages.length === 0 ? (
        <p className="account-outbox__state" role="status">
          {t('Memuat riwayat pesan…')}
        </p>
      ) : error ? (
        <p className="account-inline-alert" role="alert">
          <AlertCircle size={17} strokeWidth={1.9} aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : messages.length === 0 ? (
        <div className="account-empty">
          <span className="account-empty__icon" aria-hidden="true">
            <Mail size={28} strokeWidth={1.5} />
          </span>
          <h3>{t('Belum ada pesan')}</h3>
          <p>
            {t('Setelah Anda membuat pesanan, salinan Email konfirmasi dan pesan WhatsApp akan muncul di sini.')}
          </p>
        </div>
      ) : (
        <ul className="outbox-list">
          {messages.map((message) => {
            const open = openId === message.id
            const isWhatsApp = message.channel === 'whatsapp'
            return (
              <li key={message.id} className={classNames('outbox-item', open && 'is-open')}>
                <button
                  type="button"
                  className="outbox-item__head"
                  onClick={() => setOpenId(open ? null : message.id)}
                  aria-expanded={open}
                  aria-controls={`outbox-body-${message.id}`}
                >
                  <span className={`outbox-item__icon outbox-item__icon--${message.channel}`} aria-hidden="true">
                    {isWhatsApp ? <Phone size={16} strokeWidth={1.9} /> : <Mail size={16} strokeWidth={1.9} />}
                  </span>
                  <span className="outbox-item__summary">
                    <strong>{isEn && message.subjectEn ? message.subjectEn : message.subject}</strong>
                    <span>
                      {isWhatsApp ? 'WhatsApp' : 'Email'} · {message.recipient} ·{' '}
                      {formatOrderDateTime(message.createdAt, isEn ? 'en-US' : 'id-ID')}
                    </span>
                  </span>
                  <span className="outbox-item__badge">{t('Simulasi')}</span>
                  <span className="outbox-item__chevron" aria-hidden="true">
                    {open ? '−' : '+'}
                  </span>
                </button>
                {open ? (
                  <div className="outbox-item__body" id={`outbox-body-${message.id}`}>
                    <pre>{isEn && message.bodyEn ? message.bodyEn : message.body}</pre>
                    {message.orderId ? (
                      <a href="#/akun?bagian=pesanan" className="link-arrow link-arrow--small">
                        {t('Lihat pesanan {id}', { id: message.orderId })}
                        <ArrowUpRight size={14} strokeWidth={1.8} aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function scrollToSection(key, behavior = 'smooth') {
  const target = document.getElementById(`bagian-${key}`)
  if (target) target.scrollIntoView({ behavior, block: 'start' })
}

function prefersReducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

function OrderCard({ order, onCancelRequest, onShareOrder, onNotify }) {
  const { t, isEn } = useI18n()
  const locale = isEn ? 'en-US' : 'id-ID'
  const created = new Date(order.createdAt)
  const dateLabel = Number.isNaN(created.getTime())
    ? t('Tanggal tidak tersedia')
    : isEn
      ? new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'long', year: 'numeric' }).format(created)
      : formatDateID(created)
  const items = Array.isArray(order.items) ? order.items : []
  const events = Array.isArray(order.events) ? order.events : []
  const meta = getOrderStatusMeta(order.status)
  const StatusIcon = STATUS_ICONS[order.status] || Clock3
  const canCancel = canUserCancelOrder(order.status)
  const isCancelled = order.status === 'cancelled'
  const paidMethod = getPaymentMethod(order.paymentId)
  const showPaymentBox =
    order.paymentStatus === 'pending' && !isCancelled && (order.paymentCode || paidMethod?.steps?.length)

  return (
    <li className={classNames('order-card', isCancelled && 'order-card--cancelled')}>
      <header className="order-card__head">
        <div className="order-card__head-id">
          <span className="order-card__id">{order.id}</span>
          <span className="order-card__date">{dateLabel}</span>
        </div>
        <span className={`order-status order-status--${meta.tone}`}>
          <StatusIcon size={13} strokeWidth={2} aria-hidden="true" />
          {t(meta.label)}
        </span>
      </header>

      <ul className="order-card__items">
        {items.map((item, index) => (
          <li className="order-item" key={`${item.id}-${item.color}-${index}`}>
            <span className="order-item__thumb">
              <img src={item.image} alt="" aria-hidden="true" loading="lazy" decoding="async" />
            </span>
            <span className="order-item__info">
              <strong>{item.name}</strong>
              <span>
                {item.color}
                {item.size ? ` · ${t('Ukuran')} ${item.size}` : ''} · {item.qty}× {formatIDR(item.price)}
              </span>
            </span>
            <span className="order-item__total">{formatIDR(item.price * item.qty)}</span>
          </li>
        ))}
      </ul>

      <dl className="order-card__meta">
        <div>
          <dt>{t('Pengiriman')}</dt>
          <dd>
            {order.courierLabel ? `${order.courierLabel} · ` : ''}
            {t(order.shippingLabel)} · {t(order.shippingEta)}
          </dd>
        </div>
        <div>
          <dt>{t('Pembayaran')}</dt>
          <dd>
            {t(order.paymentLabel)} ({t('simulasi')})
            <span className={`pay-pill pay-pill--${order.paymentStatus || 'pending'}`}>
              {paymentStatusLabel(order.paymentStatus, t)}
            </span>
          </dd>
        </div>
        <div>
          <dt>{isCancelled ? t('Status akhir') : t('Estimasi tiba')}</dt>
          <dd>{isCancelled ? t('Pesanan dibatalkan') : localizeLongDate(order.estimatedDelivery, locale)}</dd>
        </div>
      </dl>

      {order.trackingNumber ? (
        <div className="order-card__resi" role="group" aria-label={t('Nomor resi pengiriman')}>
          <span className="order-card__resi-icon" aria-hidden="true">
            <Truck size={17} strokeWidth={1.8} />
          </span>
          <div>
            <span>{t('Nomor resi')} · {order.courierLabel || t('Kurir')}</span>
            <strong>{order.trackingNumber}</strong>
          </div>
          <span className="order-card__resi-note">
            {order.status === 'shipped'
              ? t('Paket dalam perjalanan')
              : order.status === 'completed'
                ? t('Paket telah diterima')
                : t('Resi tercatat')}
          </span>
        </div>
      ) : order.status === 'shipped' || order.status === 'completed' ? (
        <p className="order-card__resi order-card__resi--pending">
          <Truck size={16} strokeWidth={1.8} aria-hidden="true" />{' '}
          {t('Nomor resi belum tersedia — Admin akan memperbaruinya saat paket diserahkan ke kurir.')}
        </p>
      ) : null}

      {showPaymentBox ? (
        <div className="order-card__paybox">
          <div className="order-card__paybox-head">
            <span>
              <Clock3 size={15} strokeWidth={1.8} aria-hidden="true" /> {t('Menunggu pembayaran')} ·{' '}
              {t(order.paymentLabel)}
            </span>
            {order.paymentCode ? <code>{order.paymentCode}</code> : null}
          </div>
          {order.paymentId === 'qris' ? (
            <p>
              {t('Pindai kode QR yang tampil saat checkout. Pada mode simulasi, Admin akan mengonfirmasi pembayaran Anda secara manual dari Dasbor Admin.')}
            </p>
          ) : paidMethod?.steps?.length ? (
            <ol>
              {(isEn && paidMethod.stepsEn ? paidMethod.stepsEn : paidMethod.steps).map((stepText, index) => (
                <li key={index}>{stepText}</li>
              ))}
            </ol>
          ) : null}
        </div>
      ) : null}

      {order.paymentStatus === 'cod' && !isCancelled ? (
        <p className="order-card__cod-note">
          <Clock3 size={15} strokeWidth={1.8} aria-hidden="true" /> {t('Bayar tunai')}{' '}
          <strong>{formatIDR(order.total)}</strong> {t('ke kurir saat paket tiba (COD simulasi).')}
        </p>
      ) : null}

      {events.length > 0 ? (
        <ol className="order-timeline" aria-label={t('Riwayat status pesanan {id}', { id: order.id })}>
          {events.map((event, index) => {
            const eventMeta = getOrderStatusMeta(event.status)
            return (
              <li
                key={`${event.status}-${event.createdAt}-${index}`}
                className={`order-timeline__item order-timeline__item--${eventMeta.tone}`}
              >
                <span className="order-timeline__dot" aria-hidden="true" />
                <div className="order-timeline__body">
                  <div className="order-timeline__top">
                    <strong>{t(eventMeta.label)}</strong>
                    <time dateTime={event.createdAt}>{formatOrderDateTime(event.createdAt, locale)}</time>
                  </div>
                  {event.note ? <p>{t(event.note)}</p> : null}
                  <span className="order-timeline__actor">
                    {event.actorRole === 'admin' ? t('Admin KANA') : t('Pembeli')}
                    {event.actorName ? ` · ${event.actorName}` : ''}
                  </span>
                </div>
              </li>
            )
          })}
        </ol>
      ) : null}

      <OrderShare order={order} onShareOrder={onShareOrder} onNotify={onNotify} />

      <footer className="order-card__foot">
        <div className="order-card__foot-info">
          <span className="order-card__breakdown">
            {t('Subtotal')} {formatIDR(order.subtotal)}
            {order.discount > 0
              ? ` · ${t('Diskon')} ${order.promoCode || 'promo'} −${formatIDR(order.discount)}`
              : ''}
            {order.shippingDiscount > 0
              ? ` · ${t('Potongan ongkir')} −${formatIDR(order.shippingDiscount)}`
              : ''}{' '}
            · {t('Ongkir')} {order.shippingCost === 0 ? t('Gratis') : formatIDR(order.shippingCost)}
          </span>
          {order.isGift ? (
            <span className="order-card__gift">
              {t('Dikirim sebagai hadiah')}
              {order.giftNote ? ` · “${order.giftNote}”` : ''}
            </span>
          ) : null}
        </div>
        <div className="order-card__foot-side">
          {canCancel ? (
            <button
              type="button"
              className="btn btn--ghost btn--sm order-card__cancel"
              onClick={() => onCancelRequest(order)}
            >
              <XCircle size={15} strokeWidth={1.8} aria-hidden="true" />
              {t('Batalkan Pesanan')}
            </button>
          ) : null}
          <strong>{t('Total')} {formatIDR(order.total)}</strong>
        </div>
      </footer>
    </li>
  )
}

function OrdersSkeleton() {
  const { t } = useI18n()
  return (
    <div className="order-skeleton-list" role="status" aria-live="polite" aria-busy="true">
      {[0, 1].map((index) => (
        <div key={index} className="order-skeleton" aria-hidden="true">
          <span className="order-skeleton__bar order-skeleton__bar--title" />
          <span className="order-skeleton__bar order-skeleton__bar--wide" />
          <span className="order-skeleton__bar order-skeleton__bar--medium" />
          <span className="order-skeleton__bar order-skeleton__bar--short" />
        </div>
      ))}
      <p className="order-skeleton__label">
        <LoaderCircle size={15} strokeWidth={2} className="spin" aria-hidden="true" />
        {t('Memuat pesanan dari server…')}
      </p>
    </div>
  )
}

export default function AccountPage({
  user,
  route,
  orders = [],
  ordersLoading = false,
  ordersError = '',
  onRetryOrders = () => {},
  onCancelOrder = async () => ({ ok: false, error: 'Pesanan tidak dapat dibatalkan.' }),
  onLogout,
  wishlist = [],
  wishlistProducts = [],
  sizes = null,
  sizesLoading = false,
  savedAddress = null,
  onSaveSizes = async () => ({ ok: false, error: 'Profil ukuran belum dapat disimpan.' }),
  onClearAddress = async () => ({ ok: false, error: 'Alamat tersimpan belum dapat dihapus.' }),
  onShareOrder = async () => ({ ok: false, error: 'Tautan lacak belum dapat diperbarui.' }),
  onNotify = () => {},
}) {
  const { t, isEn } = useI18n()
  const isAdmin = user.role === 'admin'
  const firstName = user.name.split(/\s+/)[0]
  const initials = getInitials(user.name)
  const created = new Date(user.createdAt)
  const since = Number.isNaN(created.getTime())
    ? '—'
    : isEn
      ? new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'long', year: 'numeric' }).format(created)
      : formatDateID(created)
  const requestedSection = route?.params?.get('bagian') || ''
  const activeSection = SECTION_LINKS.some((link) => link.key === requestedSection)
    ? requestedSection
    : 'pesanan'
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState('')

  // Tautan seperti "Koleksi Saya" (/akun?bagian=paspor) langsung menggulir ke bagian terkait.
  useEffect(() => {
    if (!requestedSection || isAdmin) return undefined
    const timer = window.setTimeout(
      () => scrollToSection(requestedSection, prefersReducedMotion() ? 'auto' : 'smooth'),
      140,
    )
    return () => window.clearTimeout(timer)
  }, [requestedSection, isAdmin])

  const handleSectionClick = (event, key) => {
    event.preventDefault()
    navigate(key === 'pesanan' ? '/akun' : `/akun?bagian=${key}`)
    // Tetap gulir meski hash sudah sama (navigasi tidak memicu perubahan rute).
    window.setTimeout(() => scrollToSection(key, prefersReducedMotion() ? 'auto' : 'smooth'), 140)
  }

  const handleConfirmCancel = async () => {
    if (!cancelTarget || cancelling) return
    setCancelling(true)
    const result = await onCancelOrder(cancelTarget.id)
    setCancelling(false)
    setCancelTarget(null)
    setCancelError(result?.ok ? '' : result?.error || t('Pesanan tidak dapat dibatalkan.'))
  }

  const handleRetry = () => {
    if (ordersLoading) return
    onRetryOrders()
  }

  const showSkeleton = ordersLoading && orders.length === 0
  const showLoadError = Boolean(ordersError) && !ordersLoading && orders.length === 0

  return (
    <div className="account">
      <div className="account__hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <a href="#/">{t('Beranda')}</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{isEn ? 'My Account' : 'Akun Saya'}</span>
          </nav>
          <div className="account__hero-row">
            <div>
              <span className="eyebrow">{isEn ? 'My Account' : 'Akun Saya'}</span>
              <h1 className="account__title">
                {isEn ? 'Hello, ' : 'Halo, '}
                <em>{firstName}.</em>
              </h1>
              <p className="account__lead">
                {isAdmin
                  ? isEn
                    ? 'Manage the catalog and process customer orders through the admin dashboard, or review your account information below.'
                    : 'Kelola katalog dan proses pesanan pelanggan melalui dasbor admin, atau periksa informasi akun Anda di bawah.'
                  : isEn
                    ? 'Track orders, save product passports, set your size profile, and share your gift wishlist in one place.'
                    : 'Pantau pesanan, simpan paspor produk, atur profil ukuran, dan bagikan wishlist hadiah Anda di satu tempat.'}
              </p>
            </div>
            {isAdmin ? (
              <a href="#/admin" className="btn btn--primary btn--lg">
                <LayoutDashboard size={18} strokeWidth={1.8} aria-hidden="true" />
                {isEn ? 'Open Admin Dashboard' : 'Buka Dasbor Admin'}
                <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </a>
            ) : (
              <a href="#/shop" className="btn btn--outline btn--lg">
                {t('Lanjut Belanja')}
                <ArrowUpRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="container account__layout">
        <aside className="account-profile" aria-labelledby="profile-title">
          <div className="account-profile__top">
            <span className="account-profile__avatar" aria-hidden="true">
              {initials}
            </span>
            <div className="account-profile__id">
              <h2 id="profile-title" className="account-profile__name">
                {user.name}
              </h2>
              <span className={`role-tag role-tag--${isAdmin ? 'admin' : 'user'}`}>
                {isAdmin ? 'Admin' : 'User'}
              </span>
            </div>
          </div>

          <dl className="account-profile__list">
            <div>
              <dt>
                <Mail size={15} strokeWidth={1.7} aria-hidden="true" />
                Email
              </dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>
                <Phone size={15} strokeWidth={1.7} aria-hidden="true" />
                {t('Telepon')}
              </dt>
              <dd>{user.phone || t('Belum diisi')}</dd>
            </div>
            <div>
              <dt>
                <CalendarDays size={15} strokeWidth={1.7} aria-hidden="true" />
                {t('Bergabung')}
              </dt>
              <dd>{since}</dd>
            </div>
            <div>
              <dt>
                <ShieldCheck size={15} strokeWidth={1.7} aria-hidden="true" />
                {t('Hak akses')}
              </dt>
              <dd>
                {isAdmin
                  ? t('Mengelola katalog dan memproses pesanan')
                  : t('Berbelanja, wishlist, checkout, dan memantau pesanan')}
              </dd>
            </div>
          </dl>

          <button type="button" className="btn btn--outline account-profile__logout" onClick={() => onLogout()}>
            <LogOut size={17} strokeWidth={1.8} aria-hidden="true" />
            {t('Keluar dari Akun')}
          </button>
          <p className="account-profile__note">
            {t('Profil dan sesi Anda dikelola backend KANA; data akun tersimpan di database server.')}
          </p>
        </aside>

        <div className="account-main">
          {isAdmin ? (
            <section className="account-admin" aria-labelledby="account-admin-title">
              <span className="account-admin__icon" aria-hidden="true">
                <LayoutDashboard size={26} strokeWidth={1.5} />
              </span>
              <span className="eyebrow eyebrow--plain">{t('Peran Admin')}</span>
              <h2 id="account-admin-title" className="account-main__title">
                {t('Kelola katalog dan')} <em>{t('pesanan KANA.')}</em>
              </h2>
              <p>
                {t('Sebagai Admin, Anda dapat menambah, mengubah, dan menghapus produk di empat kategori, sekaligus memantau pesanan masuk dari seluruh akun user. Setiap perubahan katalog langsung tercermin di storefront, sedangkan setiap perubahan status pesanan tercatat di riwayat pembeli.')}
              </p>
              <ul className="account-admin__list">
                <li>
                  <Sparkles size={15} strokeWidth={1.8} aria-hidden="true" />
                  {t('Tambah produk baru atau simpan sebagai draft sebelum tayang')}
                </li>
                <li>
                  <Sparkles size={15} strokeWidth={1.8} aria-hidden="true" />
                  {t('Atur harga coret, label, stok, warna, gambar, dan status ketersediaan')}
                </li>
                <li>
                  <Sparkles size={15} strokeWidth={1.8} aria-hidden="true" />
                  {t('Proses pesanan: Diproses → Dikemas → Dikirim → Selesai')}
                </li>
                <li>
                  <Sparkles size={15} strokeWidth={1.8} aria-hidden="true" />
                  {t('Batalkan pesanan saat masih Diproses atau Dikemas — stok otomatis dikembalikan')}
                </li>
              </ul>
              <div className="account-admin__actions">
                <a href="#/admin?tab=pesanan" className="btn btn--primary btn--lg">
                  {t('Lihat & Proses Pesanan')}
                  <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
                </a>
                <a href="#/admin" className="btn btn--outline btn--lg">
                  {t('Kelola Katalog')}
                </a>
              </div>
              <p className="account-admin__note">
                <Info size={15} strokeWidth={1.8} aria-hidden="true" />
                {t('Pembelian hanya tersedia untuk akun User. Keluar lalu masuk dengan akun user untuk berbelanja.')}
              </p>
            </section>
          ) : (
            <>
              <nav className="account-tabs" aria-label={isEn ? 'Account sections' : 'Bagian akun'}>
                {SECTION_LINKS.map((item) => {
                  const Icon = item.icon
                  const active = activeSection === item.key
                  return (
                    <a
                      key={item.key}
                      href={item.href}
                      className={`account-tab${active ? ' is-active' : ''}`}
                      aria-current={active ? 'true' : undefined}
                      onClick={(event) => handleSectionClick(event, item.key)}
                    >
                      <Icon size={15} strokeWidth={1.8} aria-hidden="true" />
                      {t(item.label)}
                    </a>
                  )
                })}
              </nav>

              <section id="bagian-pesanan" className="account-section" aria-labelledby="orders-title">
                <div className="account-main__head">
                <div>
                  <span className="eyebrow eyebrow--plain">{isEn ? 'History' : 'Riwayat'}</span>
                  <h2 id="orders-title" className="account-main__title">
                    {isEn ? 'Your Orders' : 'Pesanan Anda'}
                  </h2>
                </div>
                <span className="account-main__count" aria-live="polite">
                  {showSkeleton ? t('Memuat…') : isEn ? `${orders.length} orders` : `${orders.length} pesanan`}
                </span>
              </div>

              {showSkeleton ? (
                <OrdersSkeleton />
              ) : showLoadError ? (
                <div className="account-empty account-empty--error" role="alert">
                  <span className="account-empty__icon account-empty__icon--error" aria-hidden="true">
                    <AlertCircle size={28} strokeWidth={1.6} />
                  </span>
                  <h3>{t('Pesanan belum dapat dimuat')}</h3>
                  <p>{ordersError}</p>
                  <button type="button" className="btn btn--primary" onClick={handleRetry}>
                    <RefreshCw size={16} strokeWidth={1.9} aria-hidden="true" />
                    {t('Coba Lagi')}
                  </button>
                </div>
              ) : (
                <>
                  {ordersError ? (
                    <div className="account-inline-alert" role="alert">
                      <AlertCircle size={17} strokeWidth={1.9} aria-hidden="true" />
                      <span>{t(ordersError)}</span>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={handleRetry}
                        disabled={ordersLoading}
                      >
                        {ordersLoading ? t('Memuat…') : t('Muat Ulang')}
                      </button>
                    </div>
                  ) : null}

                  {cancelError ? (
                    <div className="account-inline-alert" role="alert">
                      <AlertCircle size={17} strokeWidth={1.9} aria-hidden="true" />
                      <span>{t(cancelError)}</span>
                    </div>
                  ) : null}

                  {orders.length === 0 ? (
                    <div className="account-empty">
                      <span className="account-empty__icon" aria-hidden="true">
                        <Package size={28} strokeWidth={1.5} />
                      </span>
                      <h3>{t('Belum ada pesanan')}</h3>
                      <p>
                        {t('Begitu Anda menyelesaikan checkout, pesanan akan tercatat di server KANA dan tampil di sini lengkap dengan status serta riwayat pemrosesannya.')}
                      </p>
                      <a href="#/shop" className="btn btn--primary">
                        {t('Mulai Belanja')}
                        <ArrowUpRight size={17} strokeWidth={1.8} aria-hidden="true" />
                      </a>
                    </div>
                  ) : (
                    <ul className="order-list">
                      {orders.map((order) => (
                        <OrderCard
                          key={order.id}
                          order={order}
                          onCancelRequest={(target) => {
                            setCancelError('')
                            setCancelTarget(target)
                          }}
                          onShareOrder={onShareOrder}
                          onNotify={onNotify}
                        />
                      ))}
                    </ul>
                  )}
                </>
              )}

              <p className="account-disclaimer">
                <Info size={15} strokeWidth={1.8} aria-hidden="true" />
                {t('Pesanan tersimpan di database server KANA dan diproses Admin melalui Dasbor Admin (Diproses → Dikemas → Dikirim → Selesai). Anda dapat membatalkan pesanan sendiri selama statusnya masih Diproses; stok produk akan dikembalikan. Pembayaran dan pengiriman tetap simulasi — tidak ada transaksi atau produk fisik yang nyata.')}
              </p>
              </section>

              <PassportsSection
          revision={orders.map((order) => `${order.id}:${order.status}`).join('|')}
        />

              <ProfileSection
                sizes={sizes}
                sizesLoading={sizesLoading}
                savedAddress={savedAddress}
                onSaveSizes={onSaveSizes}
                onClearAddress={onClearAddress}
              />

              <GiftWishlistSection
                wishlist={wishlistProducts.map((product) => product.id)}
                wishlistProducts={wishlistProducts}
              />

              <OutboxSection
                revision={`${orders.map((order) => `${order.id}:${order.status}:${order.paymentStatus}:${order.trackingNumber}`).join('|')}`}
              />
            </>
          )}
        </div>
      </div>

      {cancelTarget ? (
        <ConfirmDialog
          id="cancel-order"
          eyebrow={t('Batalkan Pesanan')}
          icon={XCircle}
          tone="danger"
          busy={cancelling}
          busyLabel={t('Membatalkan Pesanan…')}
          title={
            <>
              {t('Batalkan pesanan')} <em>{cancelTarget.id}</em>?
            </>
          }
          description={
            <>
              {t('Pesanan akan berstatus')} <strong>{t('Dibatalkan')}</strong>{' '}
              {t('dan tidak dapat dikembalikan. Stok produk yang sempat dikurangi akan dikembalikan ke katalog, dan paspor produk dari pesanan ini akan dinonaktifkan. Tindakan ini hanya tersedia selama pesanan masih')}{' '}
              <strong>{t('Diproses')}</strong>.
            </>
          }
          confirmLabel={t('Ya, Batalkan Pesanan')}
          cancelLabel={t('Jangan Batalkan')}
          onConfirm={handleConfirmCancel}
          onCancel={() => {
            if (!cancelling) setCancelTarget(null)
          }}
        />
      ) : null}
    </div>
  )
}
