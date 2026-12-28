import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  BellRing,
  Boxes,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Clock3,
  CreditCard,
  Eye,
  LayoutDashboard,
  LoaderCircle,
  Package,
  PackageX,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SearchX,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  Truck,
  UserRound,
  X,
  XCircle,
} from 'lucide-react'
import AdminProductForm from './AdminProductForm'
import ConfirmDialog from './ConfirmDialog'
import { LOW_STOCK_THRESHOLD } from '../data/catalog'
import { CATEGORIES, getCategoryLabel } from '../data/products'
import { useCatalog } from '../context/CatalogContext'
import { api } from '../lib/api'
import {
  ORDER_ACTION_LABEL,
  ORDER_NEXT_FORWARD,
  ORDER_NEXT_STATUS,
  ORDER_STATUS_META,
  ORDER_STATUS_ORDER,
  formatOrderDateTime,
  getOrderStatusMeta,
} from '../lib/orders'
import { navigate, useEscape, useFocusTrap } from '../hooks'
import { classNames, formatIDR } from '../lib/utils'

const STATUS_OPTIONS = [
  { value: 'all', label: 'Semua status' },
  { value: 'active', label: 'Aktif' },
  { value: 'draft', label: 'Draft' },
]

const STATUS_ICONS = {
  processing: Clock3,
  packed: Package,
  shipped: Truck,
  completed: CheckCircle2,
  cancelled: XCircle,
}

const EMPTY_SUMMARY = {
  total: 0,
  processing: 0,
  packed: 0,
  shipped: 0,
  completed: 0,
  cancelled: 0,
}

function summarizeOrders(list) {
  const summary = { ...EMPTY_SUMMARY }
  list.forEach((order) => {
    summary.total += 1
    if (summary[order.status] !== undefined) summary[order.status] += 1
  })
  return summary
}

function normalizeSummary(raw, list) {
  if (!raw || typeof raw !== 'object') return summarizeOrders(list)
  const summary = { ...EMPTY_SUMMARY }
  ORDER_STATUS_ORDER.forEach((status) => {
    const value = Number(raw[status])
    summary[status] = Number.isFinite(value) && value >= 0 ? value : 0
  })
  const total = Number(raw.total)
  summary.total = Number.isFinite(total) && total >= 0 ? total : list.length
  return summary
}

function OrderStatusPill({ status }) {
  const meta = getOrderStatusMeta(status)
  const Icon = STATUS_ICONS[status] || Clock3
  return (
    <span className={`order-status order-status--${meta.tone}`}>
      <Icon size={13} strokeWidth={2} aria-hidden="true" />
      {meta.label}
    </span>
  )
}

function matchesFilters(product, tokens, categoryFilter, statusFilter) {
  if (categoryFilter !== 'all' && product.category !== categoryFilter) return false
  if (statusFilter !== 'all' && product.status !== statusFilter) return false
  if (tokens.length === 0) return true
  const haystack = [
    product.name,
    getCategoryLabel(product.category),
    product.tagline,
    product.badge || '',
    product.id,
    product.slug,
    product.status === 'draft' ? 'draft disembunyikan' : 'aktif active tayang',
  ]
    .join(' ')
    .toLowerCase()
  return tokens.every((token) => haystack.includes(token))
}

function orderMatches(order, tokens, statusFilter) {
  if (statusFilter !== 'all' && order.status !== statusFilter) return false
  if (tokens.length === 0) return true
  const customer = order.customer || {}
  const haystack = [
    order.id,
    order.status,
    getOrderStatusMeta(order.status).label,
    customer.fullName,
    customer.email,
    customer.phone,
    customer.city,
    customer.province,
    customer.postalCode,
    order.account?.name,
    order.account?.email,
    order.paymentLabel,
    order.shippingLabel,
    ...(Array.isArray(order.items) ? order.items.map((item) => `${item.name} ${item.color}`) : []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return tokens.every((token) => haystack.includes(token))
}

function StockCell({ stock, watchers }) {
  const state = stock <= 0 ? 'out' : stock <= LOW_STOCK_THRESHOLD ? 'low' : 'ok'
  const label = state === 'out' ? 'Habis' : state === 'low' ? 'Menipis' : 'Tersedia'
  const stockWatchers = Number(watchers?.stock) || 0
  const priceWatchers = Number(watchers?.price) || 0
  return (
    <>
      <span className="admin-stock__value">{stock}</span>
      <span className={`stock-pill stock-pill--${state}`}>{label}</span>
      {stockWatchers + priceWatchers > 0 ? (
        <span className="admin-watchers">
          {stockWatchers > 0 ? (
            <span
              className="admin-watchers__badge admin-watchers__badge--stock"
              title={`${stockWatchers} pengguna menunggu restock produk ini`}
            >
              <BellRing size={12} strokeWidth={1.9} aria-hidden="true" />
              {stockWatchers} tunggu restock
            </span>
          ) : null}
          {priceWatchers > 0 ? (
            <span
              className="admin-watchers__badge admin-watchers__badge--price"
              title={`${priceWatchers} pengguna memantau penurunan harga produk ini`}
            >
              <Tag size={12} strokeWidth={1.9} aria-hidden="true" />
              {priceWatchers} pantau harga
            </span>
          ) : null}
        </span>
      ) : null}
    </>
  )
}

/* ── Detail pesanan (modal, khusus Admin) ─────────────────── */

function AdminOrderModal({ order, onClose, onUpdateStatus, onNotify }) {
  const trapRef = useFocusTrap(true)
  const [note, setNote] = useState('')
  const [busyAction, setBusyAction] = useState(null)
  const [error, setError] = useState('')
  const [confirmCancel, setConfirmCancel] = useState(false)

  const busy = Boolean(busyAction)
  const requestClose = () => {
    if (busy) return
    onClose()
  }

  useEscape(requestClose, !confirmCancel)

  const meta = getOrderStatusMeta(order.status)
  const nextStatuses = ORDER_NEXT_STATUS[order.status] || []
  const forward = ORDER_NEXT_FORWARD[order.status] || null
  const canCancel = nextStatuses.includes('cancelled')
  const customer = order.customer || {}
  const items = Array.isArray(order.items) ? order.items : []
  const events = Array.isArray(order.events) ? order.events : []
  const defaultPlaceholder = getOrderStatusMeta(forward || 'cancelled').description

  const handleStatus = async (target) => {
    if (busyAction) return
    setBusyAction(target)
    setError('')
    const result = await onUpdateStatus(order.id, target, note.trim())
    setBusyAction(null)
    setConfirmCancel(false)
    if (!result?.ok) {
      setError(result?.error || 'Status pesanan tidak dapat diperbarui.')
      return
    }
    setNote('')
    onNotify(`Pesanan ${order.id} kini berstatus ${getOrderStatusMeta(target).label}.`)
  }

  return (
    <div className="modal-root modal-root--admin modal-root--order">
      <div className="overlay-backdrop" onClick={requestClose} aria-hidden="true" />
      <div
        ref={trapRef}
        className="admin-modal admin-order-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-order-title"
        tabIndex={-1}
      >
        <header className="admin-modal__head">
          <div className="admin-modal__head-text">
            <span className="eyebrow eyebrow--plain">Detail Pesanan</span>
            <h2 id="admin-order-title" className="admin-modal__title">
              {order.id}
            </h2>
            <p className="admin-order-modal__sub">
              Dibuat {formatOrderDateTime(order.createdAt)} · Diperbarui{' '}
              {formatOrderDateTime(order.updatedAt)}
            </p>
          </div>
          <div className="admin-order-modal__head-side">
            <OrderStatusPill status={order.status} />
            <button
              type="button"
              className="overlay-close admin-modal__close"
              onClick={requestClose}
              aria-label="Tutup detail pesanan"
              disabled={busy}
            >
              <X size={20} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="admin-modal__body admin-order-modal__body">
          {error ? (
            <div className="admin-alert" role="alert">
              <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="admin-order-grid">
            <section className="admin-order-box" aria-labelledby="admin-order-customer">
              <h3 id="admin-order-customer" className="admin-order-box__title">
                <UserRound size={16} strokeWidth={1.8} aria-hidden="true" />
                Pelanggan &amp; Pengiriman
              </h3>
              <dl className="admin-order-dl">
                <div>
                  <dt>Nama penerima</dt>
                  <dd>{customer.fullName || '—'}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{customer.email || '—'}</dd>
                </div>
                <div>
                  <dt>Telepon</dt>
                  <dd>{customer.phone || '—'}</dd>
                </div>
                <div>
                  <dt>Akun pemesan</dt>
                  <dd>
                    {order.account
                      ? `${order.account.name} · ${order.account.email}`
                      : customer.email || '—'}
                  </dd>
                </div>
                <div className="admin-order-dl__wide">
                  <dt>Alamat pengiriman</dt>
                  <dd>
                    {customer.address || '—'}
                    {customer.city || customer.province || customer.postalCode ? (
                      <>
                        <br />
                        {[customer.city, customer.province, customer.postalCode]
                          .filter(Boolean)
                          .join(', ')}
                      </>
                    ) : null}
                  </dd>
                </div>
                {customer.notes ? (
                  <div className="admin-order-dl__wide">
                    <dt>Catatan untuk kurir</dt>
                    <dd>{customer.notes}</dd>
                  </div>
                ) : null}
              </dl>
            </section>

            <section className="admin-order-box" aria-labelledby="admin-order-payment">
              <h3 id="admin-order-payment" className="admin-order-box__title">
                <CreditCard size={16} strokeWidth={1.8} aria-hidden="true" />
                Pembayaran &amp; Pengantaran
              </h3>
              <dl className="admin-order-dl">
                <div>
                  <dt>Metode pembayaran</dt>
                  <dd>
                    {order.paymentLabel}{' '}
                    <span className="admin-order-tag">Simulasi, tanpa transaksi nyata</span>
                  </dd>
                </div>
                <div>
                  <dt>Layanan pengiriman</dt>
                  <dd>
                    {order.shippingLabel} · {order.shippingEta}
                  </dd>
                </div>
                <div>
                  <dt>{order.status === 'cancelled' ? 'Status pengiriman' : 'Estimasi tiba'}</dt>
                  <dd>
                    {order.status === 'cancelled'
                      ? 'Tidak dikirim — pesanan dibatalkan'
                      : order.estimatedDelivery}
                  </dd>
                </div>
                <div>
                  <dt>Kirim sebagai hadiah</dt>
                  <dd>
                    {order.isGift
                      ? order.giftNote
                        ? `Ya · “${order.giftNote}”`
                        : 'Ya, tanpa pesan khusus'
                      : 'Tidak'}
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          <section className="admin-order-box" aria-labelledby="admin-order-items">
            <h3 id="admin-order-items" className="admin-order-box__title">
              <ShoppingBag size={16} strokeWidth={1.8} aria-hidden="true" />
              Item Pesanan
              <span className="admin-order-box__count">{order.itemCount} unit</span>
            </h3>
            <ul className="admin-order-items">
              {items.map((item, index) => (
                <li className="admin-order-item" key={`${item.id}-${item.color}-${index}`}>
                  <span className="admin-order-item__thumb">
                    <img src={item.image} alt="" aria-hidden="true" loading="lazy" decoding="async" />
                  </span>
                  <span className="admin-order-item__info">
                    <strong>{item.name}</strong>
                    <span>
                      {item.color} · {item.qty}× {formatIDR(item.price)} ·{' '}
                      {getCategoryLabel(item.category)}
                    </span>
                  </span>
                  <span className="admin-order-item__price">
                    {formatIDR(item.price * item.qty)}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="admin-order-totals">
              <div>
                <dt>Subtotal</dt>
                <dd>{formatIDR(order.subtotal)}</dd>
              </div>
              <div>
                <dt>Pengiriman</dt>
                <dd>{order.shippingCost === 0 ? 'Gratis' : formatIDR(order.shippingCost)}</dd>
              </div>
              <div className="admin-order-totals__grand">
                <dt>Total</dt>
                <dd>{formatIDR(order.total)}</dd>
              </div>
            </dl>
          </section>

          <section className="admin-order-box" aria-labelledby="admin-order-history">
            <h3 id="admin-order-history" className="admin-order-box__title">
              <Clock3 size={16} strokeWidth={1.8} aria-hidden="true" />
              Riwayat Status
            </h3>
            <ol className="admin-order-timeline">
              {events.map((event, index) => {
                const eventMeta = getOrderStatusMeta(event.status)
                return (
                  <li
                    key={`${event.status}-${event.createdAt}-${index}`}
                    className={`admin-order-timeline__item admin-order-timeline__item--${eventMeta.tone}`}
                  >
                    <span className="admin-order-timeline__dot" aria-hidden="true" />
                    <div className="admin-order-timeline__body">
                      <div className="admin-order-timeline__top">
                        <strong>{eventMeta.label}</strong>
                        <time dateTime={event.createdAt}>
                          {formatOrderDateTime(event.createdAt)}
                        </time>
                      </div>
                      {event.note ? <p>{event.note}</p> : null}
                      <span className="admin-order-timeline__actor">
                        {event.actorRole === 'admin' ? 'Admin KANA' : 'Pembeli'}
                        {event.actorName ? ` · ${event.actorName}` : ''}
                      </span>
                    </div>
                  </li>
                )
              })}
            </ol>
          </section>
        </div>

        <footer className="admin-modal__foot admin-order-modal__foot">
          {nextStatuses.length === 0 ? (
            <>
              <p className="admin-modal__hint">
                <CheckCircle2 size={16} strokeWidth={1.8} aria-hidden="true" />
                Pesanan berstatus {meta.label} — tidak ada perubahan status lanjutan.
              </p>
              <div className="admin-modal__actions">
                <button type="button" className="btn btn--outline" onClick={requestClose}>
                  Tutup
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="admin-order-note">
                <label htmlFor="admin-order-note">
                  Catatan status <span className="field__optional">(opsional)</span>
                </label>
                <input
                  id="admin-order-note"
                  type="text"
                  maxLength={160}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder={`Kosongkan untuk catatan bawaan: “${defaultPlaceholder}”`}
                  disabled={busy}
                  autoComplete="off"
                />
              </div>
              <div className="admin-modal__actions admin-order-modal__actions">
                {canCancel ? (
                  <button
                    type="button"
                    className="btn btn--outline admin-order-cancel"
                    onClick={() => setConfirmCancel(true)}
                    disabled={busy}
                  >
                    <XCircle size={17} strokeWidth={1.8} aria-hidden="true" />
                    Batalkan Pesanan
                  </button>
                ) : null}
                {forward ? (
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => handleStatus(forward)}
                    disabled={busy}
                    aria-busy={busyAction === forward || undefined}
                  >
                    {busyAction === forward ? (
                      <>
                        <LoaderCircle size={17} strokeWidth={2} className="spin" aria-hidden="true" />
                        Memproses…
                      </>
                    ) : (
                      <>
                        {forward === 'packed' ? (
                          <Package size={17} strokeWidth={1.8} aria-hidden="true" />
                        ) : forward === 'shipped' ? (
                          <Truck size={17} strokeWidth={1.8} aria-hidden="true" />
                        ) : (
                          <CheckCircle2 size={17} strokeWidth={1.8} aria-hidden="true" />
                        )}
                        {ORDER_ACTION_LABEL[forward]}
                      </>
                    )}
                  </button>
                ) : null}
              </div>
            </>
          )}
        </footer>
      </div>

      {confirmCancel ? (
        <ConfirmDialog
          id="admin-cancel-order"
          eyebrow="Batalkan Pesanan"
          icon={XCircle}
          tone="danger"
          busy={busyAction === 'cancelled'}
          busyLabel="Membatalkan Pesanan…"
          title={
            <>
              Batalkan pesanan <em>{order.id}</em>?
            </>
          }
          description={
            <>
              Status akan menjadi <strong>Dibatalkan</strong> dan tidak dapat dikembalikan. Seluruh
              stok produk dalam pesanan ini dikembalikan ke katalog, dan pembeli akan melihat
              pembaruan tersebut di halaman Akun Saya.
            </>
          }
          confirmLabel="Ya, Batalkan Pesanan"
          cancelLabel="Jangan Batalkan"
          onConfirm={() => handleStatus('cancelled')}
          onCancel={() => {
            if (!busy) setConfirmCancel(false)
          }}
        />
      ) : null}
    </div>
  )
}

/* ── Halaman Dasbor Admin ─────────────────────────────────── */

export default function AdminPage({ user, route, onNotify = () => {} }) {
  const { products, deleteProduct, restoreProduct, resetCatalog } = useCatalog()
  const tab = route?.params?.get('tab') === 'pesanan' ? 'orders' : 'catalog'

  /* ── Katalog ─────────────────────────────────────────────── */
  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [formState, setFormState] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [confirmBusy, setConfirmBusy] = useState(false)
  const [highlightId, setHighlightId] = useState(null)
  const highlightTimer = useRef(null)

  /* ── Pesanan ─────────────────────────────────────────────── */
  const [ordersData, setOrdersData] = useState({
    list: [],
    summary: EMPTY_SUMMARY,
    loading: true,
    refreshing: false,
    error: '',
  })
  const [orderQuery, setOrderQuery] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState('all')
  const [detailOrderId, setDetailOrderId] = useState(null)
  const [orderBusy, setOrderBusy] = useState(null)
  const ordersRequestRef = useRef(0)

  const orders = ordersData.list
  const orderSummary = ordersData.summary
  const ordersRefreshing = ordersData.loading || ordersData.refreshing
  const selectedOrder = detailOrderId
    ? orders.find((order) => order.id === detailOrderId) || null
    : null
  const modalOpen = Boolean(formState || confirm || selectedOrder)

  useEffect(() => {
    if (!modalOpen) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [modalOpen])

  useEffect(
    () => () => {
      if (highlightTimer.current) window.clearTimeout(highlightTimer.current)
    },
    [],
  )

  /* ── Muat & perbarui pesanan dari backend ────────────────── */
  const loadOrders = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = ordersRequestRef.current + 1
      ordersRequestRef.current = requestId
      setOrdersData((previous) => ({
        ...previous,
        loading: !silent || previous.list.length === 0,
        refreshing: silent && previous.list.length > 0,
        error: '',
      }))
      try {
        const data = await api.get('/api/admin/orders')
        if (ordersRequestRef.current !== requestId) return
        const list = Array.isArray(data?.orders) ? data.orders : []
        setOrdersData({
          list,
          summary: normalizeSummary(data?.summary, list),
          loading: false,
          refreshing: false,
          error: '',
        })
        // Tutup detail bila pesanan sudah tidak ada di server.
        setDetailOrderId((current) =>
          current && !list.some((order) => order.id === current) ? null : current,
        )
      } catch (requestError) {
        if (ordersRequestRef.current !== requestId) return
        setOrdersData((previous) => ({
          ...previous,
          loading: false,
          refreshing: false,
          error:
            requestError?.message ||
            'Daftar pesanan belum dapat dimuat. Periksa koneksi ke server lalu coba lagi.',
        }))
      }
    },
    [],
  )

  useEffect(() => {
    loadOrders()
    return () => {
      ordersRequestRef.current += 1
    }
  }, [loadOrders])

  const updateOrderStatus = useCallback(
    async (orderId, status, note = '') => {
      try {
        const data = await api.patch(
          `/api/admin/orders/${encodeURIComponent(orderId)}/status`,
          { status, note },
        )
        const updated = data.order
        setOrdersData((previous) => {
          const exists = previous.list.some((order) => order.id === updated.id)
          const list = exists
            ? previous.list.map((order) => (order.id === updated.id ? updated : order))
            : [updated, ...previous.list]
          return {
            ...previous,
            list,
            summary: summarizeOrders(list),
            error: '',
          }
        })
        return { ok: true, order: updated }
      } catch (requestError) {
        // 404/409 berarti data di layar tertinggal dari server — muat ulang daftar.
        if (requestError?.status === 404 || requestError?.status === 409) {
          loadOrders({ silent: true })
        }
        return {
          ok: false,
          error: requestError?.message || 'Status pesanan tidak dapat diperbarui. Silakan coba lagi.',
        }
      }
    },
    [loadOrders],
  )

  const handleQuickStatus = useCallback(
    async (order, target) => {
      if (orderBusy) return
      const key = `${order.id}:${target}`
      setOrderBusy(key)
      const result = await updateOrderStatus(order.id, target, '')
      setOrderBusy(null)
      if (result.ok) {
        onNotify(
          `Pesanan ${order.id} kini berstatus ${getOrderStatusMeta(target).label}.`,
        )
      } else {
        onNotify(result.error)
      }
    },
    [orderBusy, updateOrderStatus, onNotify],
  )

  const openOrderDetail = (order) => {
    setDetailOrderId(order.id)
  }

  const orderTokens = useMemo(
    () => orderQuery.trim().toLowerCase().split(/\s+/).filter(Boolean),
    [orderQuery],
  )

  const filteredOrders = useMemo(
    () =>
      orders.filter((order) => orderMatches(order, orderTokens, orderStatusFilter)),
    [orders, orderTokens, orderStatusFilter],
  )

  const orderFiltersActive = orderQuery.trim() !== '' || orderStatusFilter !== 'all'

  const resetOrderFilters = useCallback(() => {
    setOrderQuery('')
    setOrderStatusFilter('all')
  }, [])

  const changeTab = (nextTab) => {
    if (nextTab === tab) return
    setDetailOrderId(null)
    navigate(nextTab === 'orders' ? '/admin?tab=pesanan' : '/admin')
  }

  /* ── Penanganan katalog ──────────────────────────────────── */
  const flashRow = useCallback((id) => {
    setHighlightId(id)
    if (highlightTimer.current) window.clearTimeout(highlightTimer.current)
    highlightTimer.current = window.setTimeout(() => setHighlightId(null), 2400)
  }, [])

  const resetFilters = useCallback(() => {
    setQuery('')
    setCategoryFilter('all')
    setStatusFilter('all')
  }, [])

  const stats = useMemo(() => {
    let active = 0
    let draft = 0
    let out = 0
    let low = 0
    products.forEach((product) => {
      if (product.status === 'draft') {
        draft += 1
        return
      }
      active += 1
      if (product.stock <= 0) out += 1
      else if (product.stock <= LOW_STOCK_THRESHOLD) low += 1
    })
    return { total: products.length, active, draft, out, low, attention: out + low }
  }, [products])

  const tokens = useMemo(
    () => query.trim().toLowerCase().split(/\s+/).filter(Boolean),
    [query],
  )

  const filtered = useMemo(
    () =>
      products
        .filter((product) => matchesFilters(product, tokens, categoryFilter, statusFilter))
        .sort((a, b) => {
          const diff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          return (Number.isNaN(diff) ? 0 : diff) || a.name.localeCompare(b.name, 'id')
        }),
    [products, tokens, categoryFilter, statusFilter],
  )

  const filtersActive = query.trim() !== '' || categoryFilter !== 'all' || statusFilter !== 'all'

  const openCreate = () => setFormState({ mode: 'create', product: null })
  const openEdit = (product) => setFormState({ mode: 'edit', product })

  const handleSaved = (saved, mode) => {
    setFormState(null)
    if (!matchesFilters(saved, tokens, categoryFilter, statusFilter)) resetFilters()
    flashRow(saved.id)
    if (mode === 'create') {
      if (saved.status === 'draft') {
        onNotify(`${saved.name} disimpan sebagai draft dan belum tampil di storefront.`)
      } else {
        onNotify(`${saved.name} ditambahkan ke katalog.`, {
          actionLabel: 'Lihat Produk',
          duration: 5500,
          onAction: () => navigate(`/product/${saved.slug}`),
        })
      }
    } else {
      onNotify(
        saved.status === 'draft'
          ? `Perubahan ${saved.name} tersimpan — produk berstatus draft.`
          : `Perubahan ${saved.name} tersimpan dan tampil di storefront.`,
      )
    }
  }

  const handleConfirm = async () => {
    if (!confirm || confirmBusy) return
    if (confirm.type === 'delete') {
      const target = confirm.product
      setConfirmBusy(true)
      const result = await deleteProduct(target.id)
      setConfirmBusy(false)
      if (!result.ok) {
        setConfirm(null)
        onNotify(result.error || 'Produk tidak dapat dihapus.')
        return
      }
      setConfirm(null)
      onNotify(`${target.name} dihapus dari katalog.`, {
        actionLabel: 'Urungkan',
        duration: 6500,
        onAction: async () => {
          const restored = await restoreProduct(result.product)
          if (!restored.ok) {
            onNotify(restored.error || 'Produk tidak dapat dikembalikan.')
            return
          }
          if (!matchesFilters(restored.product, tokens, categoryFilter, statusFilter)) {
            resetFilters()
          }
          flashRow(restored.product.id)
          onNotify(`${restored.product.name} dikembalikan ke katalog.`)
        },
      })
      return
    }
    if (confirm.type === 'reset') {
      setConfirmBusy(true)
      const result = await resetCatalog()
      setConfirmBusy(false)
      setConfirm(null)
      if (!result.ok) {
        onNotify(result.error || 'Katalog tidak dapat dikembalikan.')
        return
      }
      resetFilters()
      onNotify('Katalog dikembalikan ke 16 produk contoh KANA.')
    }
  }

  const closeConfirm = () => {
    if (!confirmBusy) setConfirm(null)
  }

  /* ── Render ──────────────────────────────────────────────── */
  return (
    <div className="admin">
      <div className="admin__hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <a href="#/">Beranda</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Dasbor Admin</span>
          </nav>

          <div className="admin__hero-row">
            <div className="admin__hero-copy">
              <span className="eyebrow">Dasbor Admin</span>
              <h1 className="admin__title">
                {tab === 'orders' ? (
                  <>
                    Proses <em>pesanan pelanggan.</em>
                  </>
                ) : (
                  <>
                    Kelola <em>katalog KANA.</em>
                  </>
                )}
              </h1>
              <p className="admin__lead">
                {tab === 'orders'
                  ? 'Pantau pesanan masuk dari seluruh akun User, perbarui status pengiriman, dan batalkan pesanan bila diperlukan. Setiap perubahan tersimpan di server, tercatat di riwayat pesanan, dan langsung terlihat oleh pembeli.'
                  : 'Tambah, ubah, atau hapus produk di seluruh kategori. Setiap perubahan tersimpan di database server KANA dan langsung tercermin di storefront semua pengunjung.'}
              </p>
              <p className="admin__who">
                <ShieldCheck size={16} strokeWidth={1.8} aria-hidden="true" />
                Masuk sebagai <strong>{user.name}</strong>
                <span className="role-tag role-tag--admin">Admin</span>
              </p>
            </div>

            <div className="admin__hero-actions">
              <a href="#/shop" className="btn btn--outline btn--lg">
                Lihat Toko
                <ArrowUpRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </a>
              {tab === 'orders' ? (
                <button
                  type="button"
                  className="btn btn--primary btn--lg admin__add-btn"
                  onClick={() => loadOrders({ silent: true })}
                  disabled={ordersRefreshing}
                >
                  <RefreshCw
                    size={18}
                    strokeWidth={1.9}
                    className={ordersRefreshing ? 'spin' : undefined}
                    aria-hidden="true"
                  />
                  {ordersRefreshing ? 'Memuat…' : 'Muat Ulang Pesanan'}
                </button>
              ) : (
                <button type="button" className="btn btn--primary btn--lg admin__add-btn" onClick={openCreate}>
                  <Plus size={18} strokeWidth={2} aria-hidden="true" />
                  Tambah Produk
                </button>
              )}
            </div>
          </div>

          {tab === 'orders' ? (
            <dl className="admin-stats" aria-label="Ringkasan pesanan">
              <div className="admin-stat">
                <dt>
                  <span className="admin-stat__icon" aria-hidden="true">
                    <ShoppingBag size={18} strokeWidth={1.7} />
                  </span>
                  Total pesanan
                </dt>
                <dd>
                  <strong>{orderSummary.total}</strong>
                  <span>pesanan tercatat di server</span>
                </dd>
              </div>
              <div className={classNames('admin-stat', orderSummary.processing > 0 && 'admin-stat--warn')}>
                <dt>
                  <span className="admin-stat__icon" aria-hidden="true">
                    <Clock3 size={18} strokeWidth={1.7} />
                  </span>
                  Diproses
                </dt>
                <dd>
                  <strong>{orderSummary.processing}</strong>
                  <span>menunggu dikemas</span>
                </dd>
              </div>
              <div className="admin-stat">
                <dt>
                  <span className="admin-stat__icon" aria-hidden="true">
                    <Truck size={18} strokeWidth={1.7} />
                  </span>
                  Dalam pengiriman
                </dt>
                <dd>
                  <strong>{orderSummary.packed + orderSummary.shipped}</strong>
                  <span>
                    {orderSummary.packed} dikemas · {orderSummary.shipped} dikirim
                  </span>
                </dd>
              </div>
              <div className="admin-stat">
                <dt>
                  <span className="admin-stat__icon" aria-hidden="true">
                    <CheckCircle2 size={18} strokeWidth={1.7} />
                  </span>
                  Selesai
                </dt>
                <dd>
                  <strong>{orderSummary.completed}</strong>
                  <span>{orderSummary.cancelled} pesanan dibatalkan</span>
                </dd>
              </div>
            </dl>
          ) : (
            <dl className="admin-stats" aria-label="Ringkasan katalog">
              <div className="admin-stat">
                <dt>
                  <span className="admin-stat__icon" aria-hidden="true">
                    <Boxes size={18} strokeWidth={1.7} />
                  </span>
                  Total produk
                </dt>
                <dd>
                  <strong>{stats.total}</strong>
                  <span>produk di katalog</span>
                </dd>
              </div>
              <div className="admin-stat">
                <dt>
                  <span className="admin-stat__icon" aria-hidden="true">
                    <Store size={18} strokeWidth={1.7} />
                  </span>
                  Tayang aktif
                </dt>
                <dd>
                  <strong>{stats.active}</strong>
                  <span>terlihat di storefront</span>
                </dd>
              </div>
              <div className="admin-stat">
                <dt>
                  <span className="admin-stat__icon" aria-hidden="true">
                    <LayoutDashboard size={18} strokeWidth={1.7} />
                  </span>
                  Draft
                </dt>
                <dd>
                  <strong>{stats.draft}</strong>
                  <span>disembunyikan dari toko</span>
                </dd>
              </div>
              <div className={classNames('admin-stat', stats.attention > 0 && 'admin-stat--warn')}>
                <dt>
                  <span className="admin-stat__icon" aria-hidden="true">
                    <CircleAlert size={18} strokeWidth={1.7} />
                  </span>
                  Perlu perhatian
                </dt>
                <dd>
                  <strong>{stats.attention}</strong>
                  <span>
                    {stats.out} habis · {stats.low} stok menipis
                  </span>
                </dd>
              </div>
            </dl>
          )}
        </div>
      </div>

      <div className="container admin__body">
        <div className="admin-tabs" role="tablist" aria-label="Bagian dasbor admin">
          <button
            type="button"
            id="admin-tab-catalog"
            role="tab"
            aria-selected={tab === 'catalog'}
            aria-controls="admin-panel-catalog"
            className={classNames('admin-tab', tab === 'catalog' && 'is-active')}
            onClick={() => changeTab('catalog')}
          >
            <Boxes size={17} strokeWidth={1.8} aria-hidden="true" />
            Katalog Produk
            <span className="admin-tab__count">{products.length}</span>
          </button>
          <button
            type="button"
            id="admin-tab-orders"
            role="tab"
            aria-selected={tab === 'orders'}
            aria-controls="admin-panel-orders"
            className={classNames('admin-tab', tab === 'orders' && 'is-active')}
            onClick={() => changeTab('orders')}
          >
            <ShoppingBag size={17} strokeWidth={1.8} aria-hidden="true" />
            Pesanan Masuk
            <span className="admin-tab__count">{orderSummary.total}</span>
            {orderSummary.processing > 0 ? (
              <span className="admin-tab__dot" aria-label={`${orderSummary.processing} pesanan menunggu diproses`} />
            ) : null}
          </button>
        </div>

        {tab === 'catalog' ? (
          <>
            <div
              className="admin-panel"
              id="admin-panel-catalog"
              role="tabpanel"
              aria-labelledby="admin-tab-catalog"
            >
              <div className="admin-toolbar">
                <div className="admin-search">
                  <Search size={18} strokeWidth={1.7} aria-hidden="true" />
                  <label htmlFor="admin-search" className="sr-only">
                    Cari produk di katalog
                  </label>
                  <input
                    id="admin-search"
                    type="search"
                    placeholder="Cari nama, kategori, label…"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    autoComplete="off"
                  />
                  {query ? (
                    <button
                      type="button"
                      className="admin-search__clear"
                      onClick={() => setQuery('')}
                      aria-label="Bersihkan pencarian produk"
                    >
                      <X size={16} strokeWidth={2} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                <div className="admin-filters">
                  <label className="admin-select">
                    <span className="sr-only">Filter kategori</span>
                    <select
                      value={categoryFilter}
                      onChange={(event) => setCategoryFilter(event.target.value)}
                      aria-label="Filter kategori"
                    >
                      <option value="all">Semua kategori</option>
                      {CATEGORIES.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={15} strokeWidth={1.8} aria-hidden="true" />
                  </label>

                  <label className="admin-select">
                    <span className="sr-only">Filter status</span>
                    <select
                      value={statusFilter}
                      onChange={(event) => setStatusFilter(event.target.value)}
                      aria-label="Filter status tayang"
                    >
                      {STATUS_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={15} strokeWidth={1.8} aria-hidden="true" />
                  </label>

                  {filtersActive ? (
                    <button type="button" className="admin-reset-filter" onClick={resetFilters}>
                      Reset filter
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="admin-resultbar">
                <p aria-live="polite">
                  Menampilkan <strong>{filtered.length}</strong> dari {products.length} produk
                  {tokens.length > 0 ? (
                    <>
                      {' '}
                      untuk <em>“{query.trim()}”</em>
                    </>
                  ) : null}
                </p>
                <span className="admin-resultbar__hint">Produk terbaru di urutan atas</span>
              </div>

              {filtered.length > 0 ? (
                <ul className="admin-list" aria-label="Daftar produk katalog">
                  <li className="admin-row admin-row--head" aria-hidden="true">
                    <span>Produk</span>
                    <span>Kategori</span>
                    <span>Harga</span>
                    <span>Stok</span>
                    <span>Status</span>
                    <span className="admin-row__actions-head">Aksi</span>
                  </li>

                  {filtered.map((product) => {
                    const isDraft = product.status === 'draft'
                    return (
                      <li
                        key={product.id}
                        className={classNames('admin-row', highlightId === product.id && 'is-highlight')}
                      >
                        <div className="admin-cell admin-cell--product" data-label="Produk">
                          <span className="admin-thumb">
                            <img
                              src={product.images[0]}
                              alt=""
                              aria-hidden="true"
                              loading="lazy"
                              decoding="async"
                            />
                          </span>
                          <span className="admin-thumb-info">
                            <strong className="admin-thumb-info__name">{product.name}</strong>
                            <span className="admin-thumb-info__meta">/product/{product.slug}</span>
                          </span>
                        </div>

                        <div className="admin-cell admin-cell--category" data-label="Kategori">
                          {getCategoryLabel(product.category)}
                        </div>

                        <div className="admin-cell admin-cell--price" data-label="Harga">
                          <span className="admin-price">{formatIDR(product.price)}</span>
                          {product.compareAt ? (
                            <s className="admin-compare">{formatIDR(product.compareAt)}</s>
                          ) : null}
                        </div>

                        <div className="admin-cell admin-cell--stock" data-label="Stok">
                          <StockCell stock={product.stock} watchers={product.watchers} />
                        </div>

                        <div className="admin-cell admin-cell--status" data-label="Status">
                          <span
                            className={classNames(
                              'status-pill',
                              isDraft ? 'status-pill--draft' : 'status-pill--active',
                            )}
                          >
                            <span className="status-pill__dot" aria-hidden="true" />
                            {isDraft ? 'Draft' : 'Aktif'}
                          </span>
                        </div>

                        <div className="admin-cell admin-cell--actions">
                          <button
                            type="button"
                            className="admin-act"
                            onClick={() => openEdit(product)}
                            aria-label={`Edit produk ${product.name}`}
                          >
                            <Pencil size={15} strokeWidth={1.8} aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            className="admin-act admin-act--danger"
                            onClick={() => setConfirm({ type: 'delete', product })}
                            aria-label={`Hapus produk ${product.name}`}
                          >
                            <Trash2 size={15} strokeWidth={1.8} aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              ) : products.length === 0 ? (
                <div className="admin-empty">
                  <span className="admin-empty__icon" aria-hidden="true">
                    <PackageX size={28} strokeWidth={1.5} />
                  </span>
                  <h2>Katalog masih kosong</h2>
                  <p>
                    Belum ada produk di katalog. Tambahkan produk pertama Anda, atau kembalikan
                    katalog ke data contoh KANA.
                  </p>
                  <div className="admin-empty__actions">
                    <button type="button" className="btn btn--primary" onClick={openCreate}>
                      <Plus size={17} strokeWidth={2} aria-hidden="true" />
                      Tambah Produk Pertama
                    </button>
                    <button
                      type="button"
                      className="btn btn--outline"
                      onClick={() => setConfirm({ type: 'reset' })}
                    >
                      <RotateCcw size={16} strokeWidth={1.8} aria-hidden="true" />
                      Kembalikan Katalog Awal
                    </button>
                  </div>
                </div>
              ) : (
                <div className="admin-empty">
                  <span className="admin-empty__icon" aria-hidden="true">
                    <SearchX size={28} strokeWidth={1.5} />
                  </span>
                  <h2>Tidak ada produk yang cocok</h2>
                  <p>Coba kata kunci lain atau longgarkan filter kategori dan status.</p>
                  <button type="button" className="btn btn--primary" onClick={resetFilters}>
                    Reset Filter
                  </button>
                </div>
              )}
            </div>

            <div className="admin-foot">
              <div className="admin-foot__note">
                <strong>Catatan penyimpanan</strong>
                <p>
                  Katalog disimpan di database server KANA (SQLite) sehingga perubahan langsung
                  terlihat oleh semua pengunjung. Mengembalikan katalog awal akan mengganti semua
                  produk tambahan, hasil edit, dan produk yang dihapus dengan 16 produk contoh;
                  riwayat pesanan tidak terpengaruh karena menyimpan salinan datanya sendiri.
                </p>
              </div>
              <button
                type="button"
                className="btn btn--outline"
                onClick={() => setConfirm({ type: 'reset' })}
              >
                <RotateCcw size={16} strokeWidth={1.8} aria-hidden="true" />
                Kembalikan Katalog Awal
              </button>
            </div>
          </>
        ) : (
          <>
            <div
              className="admin-panel admin-orders-panel"
              id="admin-panel-orders"
              role="tabpanel"
              aria-labelledby="admin-tab-orders"
            >
              <div className="admin-toolbar">
                <div className="admin-search">
                  <Search size={18} strokeWidth={1.7} aria-hidden="true" />
                  <label htmlFor="admin-order-search" className="sr-only">
                    Cari pesanan
                  </label>
                  <input
                    id="admin-order-search"
                    type="search"
                    placeholder="Cari no. pesanan, nama, email, produk…"
                    value={orderQuery}
                    onChange={(event) => setOrderQuery(event.target.value)}
                    autoComplete="off"
                  />
                  {orderQuery ? (
                    <button
                      type="button"
                      className="admin-search__clear"
                      onClick={() => setOrderQuery('')}
                      aria-label="Bersihkan pencarian pesanan"
                    >
                      <X size={16} strokeWidth={2} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                <div className="admin-filters">
                  <label className="admin-select">
                    <span className="sr-only">Filter status pesanan</span>
                    <select
                      value={orderStatusFilter}
                      onChange={(event) => setOrderStatusFilter(event.target.value)}
                      aria-label="Filter status pesanan"
                    >
                      <option value="all">Semua status</option>
                      {ORDER_STATUS_ORDER.map((status) => (
                        <option key={status} value={status}>
                          {ORDER_STATUS_META[status].label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={15} strokeWidth={1.8} aria-hidden="true" />
                  </label>

                  {orderFiltersActive ? (
                    <button type="button" className="admin-reset-filter" onClick={resetOrderFilters}>
                      Reset filter
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="order-filter-chips" role="group" aria-label="Saring cepat status pesanan">
                <button
                  type="button"
                  className={classNames('order-chip', orderStatusFilter === 'all' && 'is-active')}
                  aria-pressed={orderStatusFilter === 'all'}
                  onClick={() => setOrderStatusFilter('all')}
                >
                  Semua
                  <span className="order-chip__count">{orderSummary.total}</span>
                </button>
                {ORDER_STATUS_ORDER.map((status) => (
                  <button
                    key={status}
                    type="button"
                    className={classNames(
                      'order-chip',
                      `order-chip--${status}`,
                      orderStatusFilter === status && 'is-active',
                    )}
                    aria-pressed={orderStatusFilter === status}
                    onClick={() => setOrderStatusFilter(status)}
                  >
                    {ORDER_STATUS_META[status].label}
                    <span className="order-chip__count">{orderSummary[status]}</span>
                  </button>
                ))}
              </div>

              <div className="admin-resultbar">
                <p aria-live="polite">
                  Menampilkan <strong>{filteredOrders.length}</strong> dari {orders.length} pesanan
                  {orderTokens.length > 0 ? (
                    <>
                      {' '}
                      untuk <em>“{orderQuery.trim()}”</em>
                    </>
                  ) : null}
                </p>
                <span className="admin-resultbar__hint">
                  {ordersRefreshing && orders.length > 0
                    ? 'Memuat ulang…'
                    : 'Pesanan terbaru di urutan atas'}
                </span>
              </div>

              {ordersData.error && orders.length > 0 ? (
                <div className="admin-inline-alert" role="alert">
                  <AlertCircle size={17} strokeWidth={1.9} aria-hidden="true" />
                  <span>{ordersData.error}</span>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => loadOrders({ silent: true })}
                    disabled={ordersRefreshing}
                  >
                    Muat Ulang
                  </button>
                </div>
              ) : null}

              {ordersData.loading && orders.length === 0 ? (
                <div className="admin-orders-state" role="status" aria-live="polite">
                  <LoaderCircle size={26} strokeWidth={1.8} className="spin" aria-hidden="true" />
                  <strong>Memuat pesanan…</strong>
                  <span>Mengambil daftar pesanan terbaru dari server KANA.</span>
                </div>
              ) : ordersData.error && orders.length === 0 ? (
                <div className="admin-orders-state admin-orders-state--error" role="alert">
                  <AlertCircle size={28} strokeWidth={1.6} aria-hidden="true" />
                  <strong>Pesanan belum dapat dimuat</strong>
                  <span>{ordersData.error}</span>
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => loadOrders()}
                    disabled={ordersRefreshing}
                  >
                    <RefreshCw size={16} strokeWidth={1.9} aria-hidden="true" />
                    Coba Lagi
                  </button>
                </div>
              ) : orders.length === 0 ? (
                <div className="admin-empty">
                  <span className="admin-empty__icon" aria-hidden="true">
                    <ShoppingBag size={28} strokeWidth={1.5} />
                  </span>
                  <h2>Belum ada pesanan masuk</h2>
                  <p>
                    Pesanan yang dibuat akun User lewat checkout akan muncul di sini, lengkap dengan
                    data pengiriman, item, dan riwayat statusnya. Muat ulang untuk memeriksa pesanan
                    baru.
                  </p>
                  <div className="admin-empty__actions">
                    <button
                      type="button"
                      className="btn btn--primary"
                      onClick={() => loadOrders({ silent: true })}
                      disabled={ordersRefreshing}
                    >
                      <RefreshCw
                        size={16}
                        strokeWidth={1.9}
                        className={ordersRefreshing ? 'spin' : undefined}
                        aria-hidden="true"
                      />
                      Muat Ulang Pesanan
                    </button>
                  </div>
                </div>
              ) : filteredOrders.length === 0 ? (
                <div className="admin-empty">
                  <span className="admin-empty__icon" aria-hidden="true">
                    <SearchX size={28} strokeWidth={1.5} />
                  </span>
                  <h2>Tidak ada pesanan yang cocok</h2>
                  <p>
                    Coba kata kunci lain atau longgarkan filter status. Total ada {orders.length}{' '}
                    pesanan di server.
                  </p>
                  <button type="button" className="btn btn--primary" onClick={resetOrderFilters}>
                    Reset Filter
                  </button>
                </div>
              ) : (
                <ul className="admin-order-list" aria-label="Daftar pesanan pelanggan">
                  {filteredOrders.map((order) => {
                    const customer = order.customer || {}
                    const items = Array.isArray(order.items) ? order.items : []
                    const forward = ORDER_NEXT_FORWARD[order.status] || null
                    const isBusy = Boolean(orderBusy)
                    const busyHere = orderBusy === `${order.id}:${forward}`
                    return (
                      <li key={order.id} className="admin-order-card">
                        <div className="admin-order-card__head">
                          <div className="admin-order-card__id">
                            <strong>{order.id}</strong>
                            <span>{formatOrderDateTime(order.createdAt)}</span>
                          </div>
                          <OrderStatusPill status={order.status} />
                        </div>

                        <div className="admin-order-card__grid">
                          <div className="admin-order-card__col">
                            <span className="admin-order-card__label">Pelanggan</span>
                            <strong className="admin-order-card__name">
                              {customer.fullName || 'Tanpa nama'}
                            </strong>
                            <span>{order.account?.email || customer.email || '—'}</span>
                            <span>
                              {[customer.city, customer.province].filter(Boolean).join(', ') || '—'}
                            </span>
                          </div>

                          <div className="admin-order-card__col">
                            <span className="admin-order-card__label">
                              Item · {order.itemCount} unit
                            </span>
                            <ul className="admin-order-card__items">
                              {items.slice(0, 3).map((item, index) => (
                                <li key={`${item.id}-${item.color}-${index}`}>
                                  {item.name} · {item.color} ×{item.qty}
                                </li>
                              ))}
                              {items.length > 3 ? (
                                <li className="admin-order-card__more">
                                  +{items.length - 3} produk lainnya
                                </li>
                              ) : null}
                            </ul>
                          </div>

                          <div className="admin-order-card__col admin-order-card__col--total">
                            <span className="admin-order-card__label">Total</span>
                            <strong>{formatIDR(order.total)}</strong>
                            <span>
                              {order.paymentLabel} · {order.shippingLabel}
                            </span>
                          </div>
                        </div>

                        <div className="admin-order-card__foot">
                          <button
                            type="button"
                            className="admin-act admin-act--detail"
                            onClick={() => openOrderDetail(order)}
                            aria-label={`Lihat detail pesanan ${order.id}`}
                          >
                            <Eye size={15} strokeWidth={1.8} aria-hidden="true" />
                            <span>Detail Pesanan</span>
                          </button>
                          {forward ? (
                            <button
                              type="button"
                              className="btn btn--primary btn--sm admin-order-card__primary"
                              onClick={() => handleQuickStatus(order, forward)}
                              disabled={isBusy}
                              aria-busy={busyHere || undefined}
                            >
                              {busyHere ? (
                                <>
                                  <LoaderCircle
                                    size={15}
                                    strokeWidth={2}
                                    className="spin"
                                    aria-hidden="true"
                                  />
                                  Memproses…
                                </>
                              ) : (
                                <>
                                  {forward === 'packed' ? (
                                    <Package size={15} strokeWidth={1.8} aria-hidden="true" />
                                  ) : forward === 'shipped' ? (
                                    <Truck size={15} strokeWidth={1.8} aria-hidden="true" />
                                  ) : (
                                    <CheckCircle2 size={15} strokeWidth={1.8} aria-hidden="true" />
                                  )}
                                  {ORDER_ACTION_LABEL[forward]}
                                </>
                              )}
                            </button>
                          ) : null}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <div className="admin-foot">
              <div className="admin-foot__note">
                <strong>Alur pemrosesan pesanan</strong>
                <p>
                  Diproses → Dikemas → Dikirim → Selesai. Admin dapat membatalkan pesanan saat masih
                  Diproses atau Dikemas; pembeli hanya dapat membatalkan saat status Diproses.
                  Pembatalan otomatis mengembalikan stok produk. Pembayaran masih disimulasikan —
                  tidak ada transaksi atau pengiriman fisik yang nyata.
                </p>
              </div>
            </div>
          </>
        )}
      </div>

      {formState ? (
        <AdminProductForm
          mode={formState.mode}
          product={formState.product}
          onClose={() => setFormState(null)}
          onSaved={handleSaved}
        />
      ) : null}

      {selectedOrder ? (
        <AdminOrderModal
          key={selectedOrder.id}
          order={selectedOrder}
          onClose={() => setDetailOrderId(null)}
          onUpdateStatus={updateOrderStatus}
          onNotify={onNotify}
        />
      ) : null}

      {confirm?.type === 'delete' ? (
        <ConfirmDialog
          id="admin-delete"
          eyebrow="Hapus Produk"
          icon={AlertTriangle}
          tone="danger"
          busy={confirmBusy}
          busyLabel="Menghapus Produk…"
          title={
            <>
              Hapus <em>{confirm.product.name}</em>?
            </>
          }
          description={
            <>
              Produk akan dihapus dari katalog server dan langsung hilang dari storefront, pencarian,
              serta tas pembeli yang menyimpannya. Anda masih dapat mengurungkan penghapusan lewat
              tombol <strong>“Urungkan”</strong> pada notifikasi setelahnya.
            </>
          }
          confirmLabel="Ya, Hapus Produk"
          cancelLabel="Batal"
          onConfirm={handleConfirm}
          onCancel={closeConfirm}
        />
      ) : null}

      {confirm?.type === 'reset' ? (
        <ConfirmDialog
          id="admin-reset"
          eyebrow="Katalog Awal"
          icon={RotateCcw}
          tone="danger"
          busy={confirmBusy}
          busyLabel="Mengembalikan Katalog…"
          title="Kembalikan katalog seperti semula?"
          description={
            <>
              Semua perubahan — produk tambahan, hasil edit, dan produk yang dihapus — akan diganti
              dengan <strong>16 produk contoh KANA</strong> beserta harga dan stok awalnya. Riwayat
              pesanan yang sudah ada tidak ikut terhapus. Tindakan ini tidak dapat diurungkan.
            </>
          }
          confirmLabel="Ya, Kembalikan Katalog"
          cancelLabel="Batal"
          onConfirm={handleConfirm}
          onCancel={closeConfirm}
        />
      ) : null}
    </div>
  )
}
