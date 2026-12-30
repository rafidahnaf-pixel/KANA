import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  BellRing,
  Boxes,
  Banknote,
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
  TrendingUp,
  Truck,
  UserRound,
  Wallet,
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
  localizeLongDate,
} from '../lib/orders'
import { navigate, useEscape, useFocusTrap } from '../hooks'
import { classNames, formatIDR } from '../lib/utils'
import { getPaymentMethod } from '../data/shipping'
import { useI18n } from '../context/I18nContext'

const PAYMENT_STATUS_TEXT = {
  paid: 'Lunas',
  pending: 'Menunggu pembayaran',
  cod: 'Bayar di tempat (COD)',
  refunded: 'Dana dikembalikan',
}

function paymentStatusText(status, t) {
  return t(PAYMENT_STATUS_TEXT[status] || PAYMENT_STATUS_TEXT.pending)
}

/* ── Laporan penjualan (tab Laporan) ──────────────────────── */

function AdminReport({ onOpenOrders, onNotify }) {
  const { t, isEn } = useI18n()
  const locale = isEn ? 'en-US' : 'id-ID'
  const dayLabel = (value) => {
    const date = new Date(`${value}T00:00:00Z`)
    if (Number.isNaN(date.getTime())) return value
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date)
  }
  const [days, setDays] = useState(14)
  const [state, setState] = useState({ loading: true, error: '', data: null })
  const requestRef = useRef(0)

  const load = useCallback(
    async (range = days, { silent = false } = {}) => {
      const requestId = requestRef.current + 1
      requestRef.current = requestId
      if (!silent) setState((previous) => ({ ...previous, loading: true, error: '' }))
      try {
        const data = await api.get(`/api/admin/reports?days=${range}`)
        if (requestRef.current !== requestId) return
        setState({ loading: false, error: '', data })
      } catch (error) {
        if (requestRef.current !== requestId) return
        setState((previous) => ({
          ...previous,
          loading: false,
          error: error?.message || t('Laporan penjualan belum dapat dimuat.'),
        }))
      }
    },
    [days],
  )

  useEffect(() => {
    load(days)
    return () => {
      requestRef.current += 1
    }
  }, [days, load])

  const report = state.data
  const summary = report?.summary || null
  const series = Array.isArray(report?.series) ? report.series : []
  const maxRevenue = series.reduce((max, point) => Math.max(max, Number(point.revenue) || 0), 0) || 1
  const statusBreakdown = report?.statusBreakdown || {}
  const topProducts = Array.isArray(report?.topProducts) ? report.topProducts : []
  const lowStock = Array.isArray(report?.lowStock) ? report.lowStock : []
  const paymentBreakdown = Array.isArray(report?.paymentBreakdown) ? report.paymentBreakdown : []
  const promos = Array.isArray(report?.promos) ? report.promos : []
  const totalStatus = Object.values(statusBreakdown).reduce((sum, value) => sum + (Number(value) || 0), 0)
  const maxPayment = paymentBreakdown.reduce((max, row) => Math.max(max, Number(row.revenue) || 0), 0) || 1

  const handleRefresh = async () => {
    await load(days, { silent: Boolean(report) })
    onNotify?.(t('Laporan penjualan diperbarui.'))
  }

  return (
    <div
      className="admin-panel admin-report"
      id="admin-panel-reports"
      role="tabpanel"
      aria-labelledby="admin-tab-reports"
    >
      <div className="admin-report__bar">
        <div className="admin-report__range" role="group" aria-label={t('Rentang laporan')}>
          {[7, 14, 30].map((value) => (
            <button
              key={value}
              type="button"
              className={classNames('report-range', days === value && 'is-active')}
              onClick={() => setDays(value)}
              aria-pressed={days === value}
            >
              {t('{n} hari', { n: value })}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn btn--outline btn--sm"
          onClick={handleRefresh}
          disabled={state.loading}
        >
          <RefreshCw
            size={15}
            strokeWidth={1.9}
            className={state.loading ? 'spin' : undefined}
            aria-hidden="true"
          />
          {t('Muat Ulang Laporan')}
        </button>
      </div>

      {state.error && report ? (
        <div className="admin-inline-alert" role="alert">
          <AlertCircle size={17} strokeWidth={1.9} aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      ) : null}

      {state.loading && !report ? (
        <div className="admin-orders-state" role="status" aria-live="polite">
          <LoaderCircle size={26} strokeWidth={1.8} className="spin" aria-hidden="true" />
          <strong>{t('Menyusun laporan…')}</strong>
          <span>{t('Menghitung penjualan, stok, dan metode pembayaran dari pesanan tercatat.')}</span>
        </div>
      ) : state.error && !report ? (
        <div className="admin-orders-state admin-orders-state--error" role="alert">
          <AlertCircle size={28} strokeWidth={1.6} aria-hidden="true" />
          <strong>{t('Laporan belum dapat dimuat')}</strong>
          <span>{t(state.error)}</span>
          <button type="button" className="btn btn--primary" onClick={() => load(days)}>
            {t('Coba Lagi')}
          </button>
        </div>
      ) : summary ? (
        <>
          <dl className="report-kpis" aria-label={t('Ringkasan kinerja toko')}>
            <div className="report-kpi report-kpi--main">
              <dt>
                <TrendingUp size={15} strokeWidth={1.8} aria-hidden="true" /> {t('Pendapatan (tanpa batal)')}
              </dt>
              <dd>
                <strong>{formatIDR(summary.revenue)}</strong>
                <span>
                  {t('{orders} pesanan sah · {units} unit · AOV {aov}', {
                    orders: summary.orders,
                    units: summary.units,
                    aov: formatIDR(summary.averageOrderValue),
                  })}
                </span>
              </dd>
            </div>
            <div className="report-kpi">
              <dt>
                <Wallet size={15} strokeWidth={1.8} aria-hidden="true" /> {t('Menunggu pembayaran')}
              </dt>
              <dd>
                <strong>{formatIDR(summary.pendingPaymentValue)}</strong>
                <span>{t('{n} pesanan belum lunas (non-COD)', { n: summary.pendingPaymentOrders })}</span>
              </dd>
            </div>
            <div className="report-kpi">
              <dt>
                <Tag size={15} strokeWidth={1.8} aria-hidden="true" /> {t('Total diskon promo')}
              </dt>
              <dd>
                <strong>{formatIDR(summary.totalDiscount)}</strong>
                <span>
                  {t('{uses} pemakaian · {free} pesanan gratis ongkir', {
                    uses: promos.reduce((sum, promo) => sum + promo.uses, 0),
                    free: summary.freeShippingOrders,
                  })}
                </span>
              </dd>
            </div>
            <div className="report-kpi">
              <dt>
                <Package size={15} strokeWidth={1.8} aria-hidden="true" /> {t('Kesehatan stok')}
              </dt>
              <dd>
                <strong>{t('{n} produk aktif', { n: summary.activeProducts })}</strong>
                <span>
                  {t('{low} menipis · {out} habis · nilai persediaan {value}', {
                    low: summary.lowStock,
                    out: summary.outOfStock,
                    value: formatIDR(summary.inventoryValue),
                  })}
                </span>
              </dd>
            </div>
            <div className="report-kpi">
              <dt>
                <XCircle size={15} strokeWidth={1.8} aria-hidden="true" /> {t('Pesanan dibatalkan')}
              </dt>
              <dd>
                <strong>{summary.cancelledOrders}</strong>
                <span>{t('nilai {value} tidak dihitung', { value: formatIDR(summary.cancelledValue) })}</span>
              </dd>
            </div>
            <div className="report-kpi">
              <dt>
                <UserRound size={15} strokeWidth={1.8} aria-hidden="true" /> {t('Pembeli unik')}
              </dt>
              <dd>
                <strong>{summary.customers}</strong>
                <span>{t('akun berbeda dengan pesanan sah')}</span>
              </dd>
            </div>
          </dl>

          <div className="report-grid">
            <section className="report-card report-card--chart" aria-labelledby="report-chart-title">
              <div className="report-card__head">
                <div>
                  <span className="eyebrow eyebrow--plain">{t('Tren {n} hari', { n: report.rangeDays })}</span>
                  <h3 id="report-chart-title">{t('Pendapatan harian')}</h3>
                </div>
                <span className="report-card__hint">
                  {t('Puncak {value}', { value: formatIDR(maxRevenue === 1 ? 0 : maxRevenue) })}
                </span>
              </div>
              {series.length > 0 ? (
                <div
                  className="report-chart"
                  role="img"
                  aria-label={t('Grafik pendapatan harian {n} hari terakhir', { n: report.rangeDays })}
                >
                  {series.map((point) => {
                    const height = Math.max(2, Math.round(((Number(point.revenue) || 0) / maxRevenue) * 100))
                    const label = dayLabel(point.date)
                    return (
                      <div
                        key={point.date}
                        className={classNames('report-chart__col', point.revenue > 0 && 'has-value')}
                        title={t('{date}: {revenue} · {orders} pesanan', {
                          date: label,
                          revenue: formatIDR(point.revenue),
                          orders: point.orders,
                        })}
                      >
                        <span className="report-chart__value">
                          {point.revenue > 0
                            ? `${Math.round(point.revenue / 1000)}${isEn ? 'k' : 'rb'}`
                            : ''}
                        </span>
                        <span className="report-chart__bar" style={{ height: `${height}%` }} />
                        <span className="report-chart__label">{label}</span>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="report-card__empty">{t('Belum ada data harian.')}</p>
              )}
            </section>

            <section className="report-card" aria-labelledby="report-status-title">
              <div className="report-card__head">
                <div>
                  <span className="eyebrow eyebrow--plain">{t('Operasional')}</span>
                  <h3 id="report-status-title">{t('Status pesanan')}</h3>
                </div>
                <button type="button" className="link-arrow link-arrow--small" onClick={onOpenOrders}>
                  {t('Kelola pesanan')} <ArrowUpRight size={14} strokeWidth={1.8} aria-hidden="true" />
                </button>
              </div>
              <ul className="report-status-list">
                {ORDER_STATUS_ORDER.map((status) => {
                  const count = Number(statusBreakdown[status]) || 0
                  const percent = totalStatus > 0 ? Math.round((count / totalStatus) * 100) : 0
                  return (
                    <li key={status}>
                      <span className="report-status-list__label">
                        {t(ORDER_STATUS_META[status].label)} <strong>{count}</strong>
                      </span>
                      <span className="report-progress" aria-hidden="true">
                        <span
                          className={`report-progress__fill report-progress__fill--${status}`}
                          style={{ width: `${percent}%` }}
                        />
                      </span>
                      <span className="report-status-list__pct">{percent}%</span>
                    </li>
                  )
                })}
              </ul>
            </section>

            <section className="report-card" aria-labelledby="report-top-title">
              <div className="report-card__head">
                <div>
                  <span className="eyebrow eyebrow--plain">{t('Produk terlaris')}</span>
                  <h3 id="report-top-title">{t('Paling banyak terjual')}</h3>
                </div>
              </div>
              {topProducts.length > 0 ? (
                <ol className="report-top-list">
                  {topProducts.map((item, index) => (
                    <li key={item.productId}>
                      <span className="report-top-list__rank">{index + 1}</span>
                      <span className="report-top-list__thumb">
                        {item.image ? <img src={item.image} alt="" aria-hidden="true" /> : null}
                      </span>
                      <span className="report-top-list__info">
                        <strong>{item.name}</strong>
                        <span>
                          {t('{category} · {units} unit terjual', {
                            category: getCategoryLabel(item.category, isEn),
                            units: item.units,
                          })}
                        </span>
                      </span>
                      <span className="report-top-list__value">{formatIDR(item.revenue)}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="report-card__empty">{t('Belum ada produk terjual pada rentang ini.')}</p>
              )}
            </section>

            <section className="report-card" aria-labelledby="report-pay-title">
              <div className="report-card__head">
                <div>
                  <span className="eyebrow eyebrow--plain">{t('Pembayaran')}</span>
                  <h3 id="report-pay-title">{t('Metode favorit pembeli')}</h3>
                </div>
              </div>
              {paymentBreakdown.length > 0 ? (
                <ul className="report-pay-list">
                  {paymentBreakdown.map((row) => (
                    <li key={row.id}>
                      <span className="report-pay-list__label">
                        {t(row.label)} <small>{t('{n} pesanan', { n: row.orders })}</small>
                      </span>
                      <span className="report-progress" aria-hidden="true">
                        <span
                          className="report-progress__fill report-progress__fill--pay"
                          style={{ width: `${Math.max(3, Math.round((row.revenue / maxPayment) * 100))}%` }}
                        />
                      </span>
                      <strong>{formatIDR(row.revenue)}</strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="report-card__empty">{t('Belum ada pembayaran tercatat.')}</p>
              )}
              {promos.length > 0 ? (
                <div className="report-promos">
                  <h4>{t('Kode promo terpakai')}</h4>
                  <div className="report-promos__chips">
                    {promos.map((promo) => (
                      <span key={promo.code} className="report-promo-chip">
                        <strong>{promo.code}</strong> {promo.uses}× · −{formatIDR(promo.discount)}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </section>

            <section className="report-card report-card--wide" aria-labelledby="report-low-title">
              <div className="report-card__head">
                <div>
                  <span className="eyebrow eyebrow--plain">{t('Perlu restock')}</span>
                  <h3 id="report-low-title">{t('Stok menipis & habis')}</h3>
                </div>
              </div>
              {lowStock.length > 0 ? (
                <ul className="report-low-list">
                  {lowStock.map((item) => (
                    <li key={item.id}>
                      <span className="report-top-list__thumb">
                        {item.image ? <img src={item.image} alt="" aria-hidden="true" /> : null}
                      </span>
                      <span className="report-top-list__info">
                        <strong>{item.name}</strong>
                        <span>{formatIDR(item.price)}</span>
                      </span>
                      <span
                        className={classNames(
                          'stock-pill',
                          item.stock <= 0 ? 'stock-pill--out' : 'stock-pill--low',
                        )}
                      >
                        {item.stock <= 0 ? t('Habis') : t('Sisa {n}', { n: item.stock })}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="report-card__empty">{t('Semua produk aktif memiliki stok aman.')}</p>
              )}
            </section>
          </div>

          <p className="admin-report__note">
            <ShieldCheck size={14} strokeWidth={1.8} aria-hidden="true" />
            {t('Laporan dihitung dari pesanan tercatat di server KANA (di luar pesanan dibatalkan) dan hanya tersedia untuk Admin.')}
          </p>
        </>
      ) : null}
    </div>
  )
}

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
  const { t } = useI18n()
  const meta = getOrderStatusMeta(status)
  const Icon = STATUS_ICONS[status] || Clock3
  return (
    <span className={`order-status order-status--${meta.tone}`}>
      <Icon size={13} strokeWidth={2} aria-hidden="true" />
      {t(meta.label)}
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
    getCategoryLabel(product.category, true),
    product.tagline,
    product.badge || '',
    product.id,
    product.slug,
    product.status === 'draft' ? 'draft disembunyikan draft hidden' : 'aktif active tayang live shown',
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
    ({ processing: 'processing', packed: 'packed', shipped: 'shipped', completed: 'completed', cancelled: 'cancelled' })[order.status] || '',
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
  const { t } = useI18n()
  const state = stock <= 0 ? 'out' : stock <= LOW_STOCK_THRESHOLD ? 'low' : 'ok'
  const label = state === 'out' ? t('Habis') : state === 'low' ? t('Menipis') : t('Tersedia')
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
              title={t('{n} pengguna menunggu restock produk ini', { n: stockWatchers })}
            >
              <BellRing size={12} strokeWidth={1.9} aria-hidden="true" />
              {t('{n} tunggu restock', { n: stockWatchers })}
            </span>
          ) : null}
          {priceWatchers > 0 ? (
            <span
              className="admin-watchers__badge admin-watchers__badge--price"
              title={t('{n} pengguna memantau penurunan harga produk ini', { n: priceWatchers })}
            >
              <Tag size={12} strokeWidth={1.9} aria-hidden="true" />
              {t('{n} pantau harga', { n: priceWatchers })}
            </span>
          ) : null}
        </span>
      ) : null}
    </>
  )
}

/* ── Detail pesanan (modal, khusus Admin) ─────────────────── */

function AdminOrderModal({ order, onClose, onUpdateStatus, onConfirmPayment, onNotify }) {
  const { t, isEn } = useI18n()
  const locale = isEn ? 'en-US' : 'id-ID'
  const trapRef = useFocusTrap(true)
  const [note, setNote] = useState('')
  const [trackingNumber, setTrackingNumber] = useState('')
  const [busyAction, setBusyAction] = useState(null)
  const [payBusy, setPayBusy] = useState(false)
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
  const defaultPlaceholder = t(getOrderStatusMeta(forward || 'cancelled').description)

  const handleStatus = async (target) => {
    if (busyAction) return
    setBusyAction(target)
    setError('')
    const extra = target === 'shipped' ? { trackingNumber: trackingNumber.trim() } : {}
    const result = await onUpdateStatus(order.id, target, note.trim(), extra)
    setBusyAction(null)
    setConfirmCancel(false)
    if (!result?.ok) {
      setError(result?.error || t('Status pesanan tidak dapat diperbarui.'))
      return
    }
    setNote('')
    setTrackingNumber('')
    onNotify(
      t('Pesanan {id} kini berstatus {status}.', {
        id: order.id,
        status: t(getOrderStatusMeta(target).label),
      }),
    )
  }

  const handlePayment = async () => {
    if (payBusy) return
    const nextPaid = order.paymentStatus !== 'paid'
    setPayBusy(true)
    setError('')
    const result = await onConfirmPayment(order.id, nextPaid)
    setPayBusy(false)
    if (!result?.ok) {
      setError(result?.error || t('Status pembayaran tidak dapat diperbarui.'))
      return
    }
    onNotify(
      nextPaid
        ? t('Pembayaran pesanan {id} ditandai lunas (simulasi).', { id: order.id })
        : t('Pembayaran pesanan {id} dikembalikan ke menunggu pembayaran.', { id: order.id }),
    )
  }

  const paidMethod = getPaymentMethod(order.paymentId)
  const isCodOrder = order.paymentId === 'cod'
  const isCancelledOrder = order.status === 'cancelled'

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
            <span className="eyebrow eyebrow--plain">{t('Detail Pesanan')}</span>
            <h2 id="admin-order-title" className="admin-modal__title">
              {order.id}
            </h2>
            <p className="admin-order-modal__sub">
              {t('Dibuat {created} · Diperbarui {updated}', {
                created: formatOrderDateTime(order.createdAt, locale),
                updated: formatOrderDateTime(order.updatedAt, locale),
              })}
            </p>
          </div>
          <div className="admin-order-modal__head-side">
            <OrderStatusPill status={order.status} />
            <button
              type="button"
              className="overlay-close admin-modal__close"
              onClick={requestClose}
              aria-label={t('Tutup detail pesanan')}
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
              <span>{t(error)}</span>
            </div>
          ) : null}

          <div className="admin-order-grid">
            <section className="admin-order-box" aria-labelledby="admin-order-customer">
              <h3 id="admin-order-customer" className="admin-order-box__title">
                <UserRound size={16} strokeWidth={1.8} aria-hidden="true" />
                {t('Pelanggan & Pengiriman')}
              </h3>
              <dl className="admin-order-dl">
                <div>
                  <dt>{t('Nama penerima')}</dt>
                  <dd>{customer.fullName || '—'}</dd>
                </div>
                <div>
                  <dt>{t('Email')}</dt>
                  <dd>{customer.email || '—'}</dd>
                </div>
                <div>
                  <dt>{t('Telepon')}</dt>
                  <dd>{customer.phone || '—'}</dd>
                </div>
                <div>
                  <dt>{t('Akun pemesan')}</dt>
                  <dd>
                    {order.account
                      ? `${order.account.name} · ${order.account.email}`
                      : customer.email || '—'}
                  </dd>
                </div>
                <div className="admin-order-dl__wide">
                  <dt>{t('Alamat pengiriman')}</dt>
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
                    <dt>{t('Catatan untuk kurir')}</dt>
                    <dd>{customer.notes}</dd>
                  </div>
                ) : null}
              </dl>
            </section>

            <section className="admin-order-box" aria-labelledby="admin-order-payment">
              <h3 id="admin-order-payment" className="admin-order-box__title">
                <CreditCard size={16} strokeWidth={1.8} aria-hidden="true" />
                {t('Pembayaran & Pengantaran')}
              </h3>
              <dl className="admin-order-dl">
                <div>
                  <dt>{t('Metode pembayaran')}</dt>
                  <dd>
                    {t(order.paymentLabel)}{' '}
                    <span className="admin-order-tag">{t('Simulasi, tanpa transaksi nyata')}</span>
                  </dd>
                </div>
                <div>
                  <dt>{t('Status pembayaran')}</dt>
                  <dd>
                    <span className={`pay-pill pay-pill--${order.paymentStatus || 'pending'}`}>
                      {paymentStatusText(order.paymentStatus, t)}
                    </span>
                    {order.paymentCode ? (
                      <>
                        {' '}
                        <code className="admin-order-code">{order.paymentCode}</code>
                      </>
                    ) : null}
                    {order.paidAt ? (
                      <>
                        <br />
                        <small>
                          {t('Dikonfirmasi {date}', { date: formatOrderDateTime(order.paidAt, locale) })}
                        </small>
                      </>
                    ) : null}
                    {!isCodOrder && !isCancelledOrder ? (
                      <button
                        type="button"
                        className="btn btn--outline btn--sm admin-pay-btn"
                        onClick={handlePayment}
                        disabled={payBusy || busy}
                      >
                        {payBusy ? (
                          <LoaderCircle size={14} strokeWidth={2} className="spin" aria-hidden="true" />
                        ) : order.paymentStatus === 'paid' ? (
                          <RotateCcw size={14} strokeWidth={1.9} aria-hidden="true" />
                        ) : (
                          <CheckCircle2 size={14} strokeWidth={1.9} aria-hidden="true" />
                        )}
                        {order.paymentStatus === 'paid' ? t('Batalkan Lunas') : t('Konfirmasi Lunas')}
                      </button>
                    ) : null}
                  </dd>
                </div>
                <div>
                  <dt>{t('Layanan pengiriman')}</dt>
                  <dd>
                    {order.courierLabel ? `${order.courierLabel} · ` : ''}
                    {t(order.shippingLabel)} · {t(order.shippingEta)}
                  </dd>
                </div>
                {order.trackingNumber ? (
                  <div>
                    <dt>{t('Nomor resi')}</dt>
                    <dd>
                      <code className="admin-order-code">{order.trackingNumber}</code>
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt>{order.status === 'cancelled' ? t('Status pengiriman') : t('Estimasi tiba')}</dt>
                  <dd>
                    {order.status === 'cancelled'
                      ? t('Tidak dikirim — pesanan dibatalkan')
                      : localizeLongDate(order.estimatedDelivery, locale)}
                  </dd>
                </div>
                <div>
                  <dt>{t('Kirim sebagai hadiah')}</dt>
                  <dd>
                    {order.isGift
                      ? order.giftNote
                        ? `${t('Ya')} · “${order.giftNote}”`
                        : t('Ya, tanpa pesan khusus')
                      : t('Tidak')}
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          <section className="admin-order-box" aria-labelledby="admin-order-items">
            <h3 id="admin-order-items" className="admin-order-box__title">
              <ShoppingBag size={16} strokeWidth={1.8} aria-hidden="true" />
              {t('Item Pesanan')}
              <span className="admin-order-box__count">{t('{n} unit', { n: order.itemCount })}</span>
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
                      {item.color}
                      {item.size ? ` · ${t('Ukuran')} ${item.size}` : ''} · {item.qty}×{' '}
                      {formatIDR(item.price)} · {getCategoryLabel(item.category, isEn)}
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
                <dt>{t('Subtotal')}</dt>
                <dd>{formatIDR(order.subtotal)}</dd>
              </div>
              {order.discount > 0 ? (
                <div>
                  <dt>
                    {t('Diskon promo')} {order.promoCode ? `(${order.promoCode})` : ''}
                  </dt>
                  <dd>−{formatIDR(order.discount)}</dd>
                </div>
              ) : null}
              <div>
                <dt>{t('Pengiriman')}</dt>
                <dd>{order.shippingCost === 0 ? t('Gratis') : formatIDR(order.shippingCost)}</dd>
              </div>
              {order.shippingDiscount > 0 ? (
                <div>
                  <dt>{t('Potongan ongkir')}</dt>
                  <dd>−{formatIDR(order.shippingDiscount)}</dd>
                </div>
              ) : null}
              <div className="admin-order-totals__grand">
                <dt>{t('Total')}</dt>
                <dd>{formatIDR(order.total)}</dd>
              </div>
            </dl>
          </section>

          <section className="admin-order-box" aria-labelledby="admin-order-history">
            <h3 id="admin-order-history" className="admin-order-box__title">
              <Clock3 size={16} strokeWidth={1.8} aria-hidden="true" />
              {t('Riwayat Status')}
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
                        <strong>{t(eventMeta.label)}</strong>
                        <time dateTime={event.createdAt}>
                          {formatOrderDateTime(event.createdAt, locale)}
                        </time>
                      </div>
                      {event.note ? <p>{t(event.note)}</p> : null}
                      <span className="admin-order-timeline__actor">
                        {event.actorRole === 'admin' ? t('Admin KANA') : t('Pembeli')}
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
                {t('Pesanan berstatus {status} — tidak ada perubahan status lanjutan.', {
                  status: t(meta.label),
                })}
              </p>
              <div className="admin-modal__actions">
                <button type="button" className="btn btn--outline" onClick={requestClose}>
                  {t('Tutup')}
                </button>
              </div>
            </>
          ) : (
            <>
              {forward === 'shipped' ? (
                <div className="admin-order-note admin-order-note--resi">
                  <label htmlFor="admin-order-resi">
                    {t('Nomor resi kurir')} <span className="field__optional">({t('opsional')})</span>
                  </label>
                  <input
                    id="admin-order-resi"
                    type="text"
                    maxLength={30}
                    value={trackingNumber}
                    onChange={(event) => setTrackingNumber(event.target.value.toUpperCase())}
                    placeholder={
                      order.trackingNumber
                        ? t('Sudah ada: {resi}', { resi: order.trackingNumber })
                        : t('Kosongkan untuk dibuat otomatis, mis. JNE1234567890')
                    }
                    disabled={busy}
                    autoComplete="off"
                    spellCheck="false"
                  />
                  <span className="admin-order-note__hint">
                    {t('Huruf, angka, dan tanda hubung (6–30 karakter). Resi otomatis mengikuti awalan kurir {courier}.', {
                      courier: order.courierLabel || t('pilihan pembeli'),
                    })}
                  </span>
                </div>
              ) : null}
              <div className="admin-order-note">
                <label htmlFor="admin-order-note">
                  {t('Catatan status')} <span className="field__optional">({t('opsional')})</span>
                </label>
                <input
                  id="admin-order-note"
                  type="text"
                  maxLength={160}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder={t('Kosongkan untuk catatan bawaan: “{note}”', { note: defaultPlaceholder })}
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
                    {t('Batalkan Pesanan')}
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
                        {t('Memproses…')}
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
                        {t(ORDER_ACTION_LABEL[forward])}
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
          eyebrow={t('Batalkan Pesanan')}
          icon={XCircle}
          tone="danger"
          busy={busyAction === 'cancelled'}
          busyLabel={t('Membatalkan Pesanan…')}
          title={
            <>
              {t('Batalkan pesanan')} <em>{order.id}</em>?
            </>
          }
          description={
            <>
              {t('Status akan menjadi')} <strong>{t('Dibatalkan')}</strong>{' '}
              {t('dan tidak dapat dikembalikan. Seluruh stok produk dalam pesanan ini dikembalikan ke katalog, dan pembeli akan melihat pembaruan tersebut di halaman Akun Saya.')}
            </>
          }
          confirmLabel={t('Ya, Batalkan Pesanan')}
          cancelLabel={t('Jangan Batalkan')}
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
  const { t, isEn } = useI18n()
  const locale = isEn ? 'en-US' : 'id-ID'
  const { products, deleteProduct, restoreProduct, resetCatalog } = useCatalog()
  const rawTab = route?.params?.get('tab')
  const tab = rawTab === 'pesanan' ? 'orders' : rawTab === 'laporan' ? 'reports' : 'catalog'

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
            t('Daftar pesanan belum dapat dimuat. Periksa koneksi ke server lalu coba lagi.'),
        }))
      }
    },
    [t],
  )

  useEffect(() => {
    loadOrders()
    return () => {
      ordersRequestRef.current += 1
    }
  }, [loadOrders])

  const applyUpdatedOrder = useCallback((updated) => {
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
  }, [])

  const updateOrderStatus = useCallback(
    async (orderId, status, note = '', extra = {}) => {
      try {
        const payload = { status, note }
        if (extra.trackingNumber) payload.trackingNumber = extra.trackingNumber
        const data = await api.patch(
          `/api/admin/orders/${encodeURIComponent(orderId)}/status`,
          payload,
        )
        const updated = data.order
        applyUpdatedOrder(updated)
        return { ok: true, order: updated }
      } catch (requestError) {
        // 404/409 berarti data di layar tertinggal dari server — muat ulang daftar.
        if (requestError?.status === 404 || requestError?.status === 409) {
          loadOrders({ silent: true })
        }
        return {
          ok: false,
          error: requestError?.message || t('Status pesanan tidak dapat diperbarui. Silakan coba lagi.'),
        }
      }
    },
    [loadOrders, applyUpdatedOrder],
  )

  const confirmPayment = useCallback(
    async (orderId, paid) => {
      try {
        const data = await api.patch(
          `/api/admin/orders/${encodeURIComponent(orderId)}/payment`,
          { paid: Boolean(paid) },
        )
        const updated = data.order
        applyUpdatedOrder(updated)
        return { ok: true, order: updated }
      } catch (requestError) {
        if (requestError?.status === 404 || requestError?.status === 409) {
          loadOrders({ silent: true })
        }
        return {
          ok: false,
          error: requestError?.message || t('Status pembayaran tidak dapat diperbarui. Silakan coba lagi.'),
        }
      }
    },
    [loadOrders, applyUpdatedOrder],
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
          t('Pesanan {id} kini berstatus {status}.', {
            id: order.id,
            status: t(getOrderStatusMeta(target).label),
          }),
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
    navigate(
      nextTab === 'orders' ? '/admin?tab=pesanan' : nextTab === 'reports' ? '/admin?tab=laporan' : '/admin',
    )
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
        onNotify(t('{name} disimpan sebagai draft dan belum tampil di storefront.', { name: saved.name }))
      } else {
        onNotify(t('{name} ditambahkan ke katalog.', { name: saved.name }), {
          actionLabel: t('Lihat Produk'),
          duration: 5500,
          onAction: () => navigate(`/product/${saved.slug}`),
        })
      }
    } else {
      onNotify(
        saved.status === 'draft'
          ? t('Perubahan {name} tersimpan — produk berstatus draft.', { name: saved.name })
          : t('Perubahan {name} tersimpan dan tampil di storefront.', { name: saved.name }),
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
        onNotify(result.error || t('Produk tidak dapat dihapus.'))
        return
      }
      setConfirm(null)
      onNotify(t('{name} dihapus dari katalog.', { name: target.name }), {
        actionLabel: t('Urungkan'),
        duration: 6500,
        onAction: async () => {
          const restored = await restoreProduct(result.product)
          if (!restored.ok) {
            onNotify(restored.error || t('Produk tidak dapat dikembalikan.'))
            return
          }
          if (!matchesFilters(restored.product, tokens, categoryFilter, statusFilter)) {
            resetFilters()
          }
          flashRow(restored.product.id)
          onNotify(t('{name} dikembalikan ke katalog.', { name: restored.product.name }))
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
        onNotify(result.error || t('Katalog tidak dapat dikembalikan.'))
        return
      }
      resetFilters()
      onNotify(t('Katalog dikembalikan ke 16 produk contoh KANA.'))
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
            <a href="#/">{t('Beranda')}</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{t('Dasbor Admin')}</span>
          </nav>

          <div className="admin__hero-row">
            <div className="admin__hero-copy">
              <span className="eyebrow">{t('Dasbor Admin')}</span>
              <h1 className="admin__title">
                {tab === 'orders' ? (
                  isEn ? (
                    <>
                      Process <em>customer orders.</em>
                    </>
                  ) : (
                    <>
                      Proses <em>pesanan pelanggan.</em>
                    </>
                  )
                ) : tab === 'reports' ? (
                  isEn ? (
                    <>
                      Track <em>store performance.</em>
                    </>
                  ) : (
                    <>
                      Pantau <em>kinerja toko.</em>
                    </>
                  )
                ) : isEn ? (
                  <>
                    Manage the <em>KANA catalog.</em>
                  </>
                ) : (
                  <>
                    Kelola <em>katalog KANA.</em>
                  </>
                )}
              </h1>
              <p className="admin__lead">
                {tab === 'orders'
                  ? isEn
                    ? 'Monitor incoming orders from all User accounts, confirm simulated payments, update shipping status with tracking numbers, and cancel orders when needed.'
                    : 'Pantau pesanan masuk dari seluruh akun User, konfirmasi pembayaran simulasi, perbarui status pengiriman beserta nomor resi, dan batalkan pesanan bila diperlukan.'
                  : tab === 'reports'
                    ? isEn
                      ? 'Sales, orders, promo discounts, payment methods, and stock health are calculated automatically from orders recorded on the KANA server.'
                      : 'Laporan penjualan, pesanan, diskon promo, metode pembayaran, dan kesehatan stok dihitung otomatis dari pesanan yang tercatat di server KANA.'
                    : isEn
                      ? 'Add, edit, or remove products across all categories. Every change is saved to the KANA server database and immediately reflected in the storefront for all visitors.'
                      : 'Tambah, ubah, atau hapus produk di seluruh kategori. Setiap perubahan tersimpan di database server KANA dan langsung tercermin di storefront semua pengunjung.'}
              </p>
              <p className="admin__who">
                <ShieldCheck size={16} strokeWidth={1.8} aria-hidden="true" />
                {t('Masuk sebagai')} <strong>{user.name}</strong>
                <span className="role-tag role-tag--admin">Admin</span>
              </p>
            </div>

            <div className="admin__hero-actions">
              <a href="#/shop" className="btn btn--outline btn--lg">
                {t('Lihat Toko')}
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
                  {ordersRefreshing ? t('Memuat…') : t('Muat Ulang Pesanan')}
                </button>
              ) : tab === 'reports' ? (
                <a href="#/admin?tab=pesanan" className="btn btn--primary btn--lg admin__add-btn">
                  <ShoppingBag size={18} strokeWidth={1.8} aria-hidden="true" />
                  {t('Proses Pesanan')}
                </a>
              ) : (
                <button type="button" className="btn btn--primary btn--lg admin__add-btn" onClick={openCreate}>
                  <Plus size={18} strokeWidth={2} aria-hidden="true" />
                  {t('Tambah Produk')}
                </button>
              )}
            </div>
          </div>

          {tab === 'orders' ? (
            <dl className="admin-stats" aria-label={t('Ringkasan pesanan')}>
              <div className="admin-stat">
                <dt>
                  <span className="admin-stat__icon" aria-hidden="true">
                    <ShoppingBag size={18} strokeWidth={1.7} />
                  </span>
                  {t('Total pesanan')}
                </dt>
                <dd>
                  <strong>{orderSummary.total}</strong>
                  <span>{t('pesanan tercatat di server')}</span>
                </dd>
              </div>
              <div className={classNames('admin-stat', orderSummary.processing > 0 && 'admin-stat--warn')}>
                <dt>
                  <span className="admin-stat__icon" aria-hidden="true">
                    <Clock3 size={18} strokeWidth={1.7} />
                  </span>
                  {t('Diproses')}
                </dt>
                <dd>
                  <strong>{orderSummary.processing}</strong>
                  <span>{t('menunggu dikemas')}</span>
                </dd>
              </div>
              <div className="admin-stat">
                <dt>
                  <span className="admin-stat__icon" aria-hidden="true">
                    <Truck size={18} strokeWidth={1.7} />
                  </span>
                  {t('Dalam pengiriman')}
                </dt>
                <dd>
                  <strong>{orderSummary.packed + orderSummary.shipped}</strong>
                  <span>
                    {t('{packed} dikemas · {shipped} dikirim', {
                      packed: orderSummary.packed,
                      shipped: orderSummary.shipped,
                    })}
                  </span>
                </dd>
              </div>
              <div className="admin-stat">
                <dt>
                  <span className="admin-stat__icon" aria-hidden="true">
                    <CheckCircle2 size={18} strokeWidth={1.7} />
                  </span>
                  {t('Selesai')}
                </dt>
                <dd>
                  <strong>{orderSummary.completed}</strong>
                  <span>{t('{n} pesanan dibatalkan', { n: orderSummary.cancelled })}</span>
                </dd>
              </div>
            </dl>
          ) : (
            <dl className="admin-stats" aria-label={t('Ringkasan katalog')}>
              <div className="admin-stat">
                <dt>
                  <span className="admin-stat__icon" aria-hidden="true">
                    <Boxes size={18} strokeWidth={1.7} />
                  </span>
                  {t('Total produk')}
                </dt>
                <dd>
                  <strong>{stats.total}</strong>
                  <span>{t('produk di katalog')}</span>
                </dd>
              </div>
              <div className="admin-stat">
                <dt>
                  <span className="admin-stat__icon" aria-hidden="true">
                    <Store size={18} strokeWidth={1.7} />
                  </span>
                  {t('Tayang aktif')}
                </dt>
                <dd>
                  <strong>{stats.active}</strong>
                  <span>{t('terlihat di storefront')}</span>
                </dd>
              </div>
              <div className="admin-stat">
                <dt>
                  <span className="admin-stat__icon" aria-hidden="true">
                    <LayoutDashboard size={18} strokeWidth={1.7} />
                  </span>
                  {t('Draft')}
                </dt>
                <dd>
                  <strong>{stats.draft}</strong>
                  <span>{t('disembunyikan dari toko')}</span>
                </dd>
              </div>
              <div className={classNames('admin-stat', stats.attention > 0 && 'admin-stat--warn')}>
                <dt>
                  <span className="admin-stat__icon" aria-hidden="true">
                    <CircleAlert size={18} strokeWidth={1.7} />
                  </span>
                  {t('Perlu perhatian')}
                </dt>
                <dd>
                  <strong>{stats.attention}</strong>
                  <span>
                    {t('{out} habis · {low} stok menipis', { out: stats.out, low: stats.low })}
                  </span>
                </dd>
              </div>
            </dl>
          )}
        </div>
      </div>

      <div className="container admin__body">
        <div className="admin-tabs" role="tablist" aria-label={t('Bagian dasbor admin')}>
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
            {t('Katalog Produk')}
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
            {t('Pesanan Masuk')}
            <span className="admin-tab__count">{orderSummary.total}</span>
            {orderSummary.processing > 0 ? (
              <span
                className="admin-tab__dot"
                aria-label={t('{n} pesanan menunggu diproses', { n: orderSummary.processing })}
              />
            ) : null}
          </button>
          <button
            type="button"
            id="admin-tab-reports"
            role="tab"
            aria-selected={tab === 'reports'}
            aria-controls="admin-panel-reports"
            className={classNames('admin-tab', tab === 'reports' && 'is-active')}
            onClick={() => changeTab('reports')}
          >
            <BarChart3 size={17} strokeWidth={1.8} aria-hidden="true" />
            {t('Laporan')}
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
                    {t('Cari produk di katalog')}
                  </label>
                  <input
                    id="admin-search"
                    type="search"
                    placeholder={t('Cari nama, kategori, label…')}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    autoComplete="off"
                  />
                  {query ? (
                    <button
                      type="button"
                      className="admin-search__clear"
                      onClick={() => setQuery('')}
                      aria-label={t('Bersihkan pencarian produk')}
                    >
                      <X size={16} strokeWidth={2} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                <div className="admin-filters">
                  <label className="admin-select">
                    <span className="sr-only">{t('Filter kategori')}</span>
                    <select
                      value={categoryFilter}
                      onChange={(event) => setCategoryFilter(event.target.value)}
                      aria-label={t('Filter kategori')}
                    >
                      <option value="all">{t('Semua kategori')}</option>
                      {CATEGORIES.map((category) => (
                        <option key={category.id} value={category.id}>
                          {isEn && category.labelEn ? category.labelEn : category.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={15} strokeWidth={1.8} aria-hidden="true" />
                  </label>

                  <label className="admin-select">
                    <span className="sr-only">{t('Filter status')}</span>
                    <select
                      value={statusFilter}
                      onChange={(event) => setStatusFilter(event.target.value)}
                      aria-label={t('Filter status tayang')}
                    >
                      {STATUS_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {t(option.label)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={15} strokeWidth={1.8} aria-hidden="true" />
                  </label>

                  {filtersActive ? (
                    <button type="button" className="admin-reset-filter" onClick={resetFilters}>
                      {t('Reset filter')}
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="admin-resultbar">
                <p aria-live="polite">
                  {t('Menampilkan')} <strong>{filtered.length}</strong> {t('dari')}{' '}
                  {products.length} {t('produk')}
                  {tokens.length > 0 ? (
                    <>
                      {' '}
                      {t('untuk')} <em>“{query.trim()}”</em>
                    </>
                  ) : null}
                </p>
                <span className="admin-resultbar__hint">{t('Produk terbaru di urutan atas')}</span>
              </div>

              {filtered.length > 0 ? (
                <ul className="admin-list" aria-label={t('Daftar produk katalog')}>
                  <li className="admin-row admin-row--head" aria-hidden="true">
                    <span>{t('Produk')}</span>
                    <span>{t('Kategori')}</span>
                    <span>{t('Harga')}</span>
                    <span>{t('Stok')}</span>
                    <span>{t('Status')}</span>
                    <span className="admin-row__actions-head">{t('Aksi')}</span>
                  </li>

                  {filtered.map((product) => {
                    const isDraft = product.status === 'draft'
                    return (
                      <li
                        key={product.id}
                        className={classNames('admin-row', highlightId === product.id && 'is-highlight')}
                      >
                        <div className="admin-cell admin-cell--product" data-label={t('Produk')}>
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

                        <div className="admin-cell admin-cell--category" data-label={t('Kategori')}>
                          {getCategoryLabel(product.category, isEn)}
                        </div>

                        <div className="admin-cell admin-cell--price" data-label={t('Harga')}>
                          <span className="admin-price">{formatIDR(product.price)}</span>
                          {product.compareAt ? (
                            <s className="admin-compare">{formatIDR(product.compareAt)}</s>
                          ) : null}
                        </div>

                        <div className="admin-cell admin-cell--stock" data-label={t('Stok')}>
                          <StockCell stock={product.stock} watchers={product.watchers} />
                        </div>

                        <div className="admin-cell admin-cell--status" data-label={t('Status')}>
                          <span
                            className={classNames(
                              'status-pill',
                              isDraft ? 'status-pill--draft' : 'status-pill--active',
                            )}
                          >
                            <span className="status-pill__dot" aria-hidden="true" />
                            {isDraft ? t('Draft') : t('Aktif')}
                          </span>
                        </div>

                        <div className="admin-cell admin-cell--actions">
                          <button
                            type="button"
                            className="admin-act"
                            onClick={() => openEdit(product)}
                            aria-label={t('Edit produk {name}', { name: product.name })}
                          >
                            <Pencil size={15} strokeWidth={1.8} aria-hidden="true" />
                            <span>{t('Edit')}</span>
                          </button>
                          <button
                            type="button"
                            className="admin-act admin-act--danger"
                            onClick={() => setConfirm({ type: 'delete', product })}
                            aria-label={t('Hapus produk {name}', { name: product.name })}
                          >
                            <Trash2 size={15} strokeWidth={1.8} aria-hidden="true" />
                            <span>{t('Hapus')}</span>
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
                  <h2>{t('Katalog masih kosong')}</h2>
                  <p>
                    {t('Belum ada produk di katalog. Tambahkan produk pertama Anda, atau kembalikan katalog ke data contoh KANA.')}
                  </p>
                  <div className="admin-empty__actions">
                    <button type="button" className="btn btn--primary" onClick={openCreate}>
                      <Plus size={17} strokeWidth={2} aria-hidden="true" />
                      {t('Tambah Produk Pertama')}
                    </button>
                    <button
                      type="button"
                      className="btn btn--outline"
                      onClick={() => setConfirm({ type: 'reset' })}
                    >
                      <RotateCcw size={16} strokeWidth={1.8} aria-hidden="true" />
                      {t('Kembalikan Katalog Awal')}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="admin-empty">
                  <span className="admin-empty__icon" aria-hidden="true">
                    <SearchX size={28} strokeWidth={1.5} />
                  </span>
                  <h2>{t('Tidak ada produk yang cocok')}</h2>
                  <p>{t('Coba kata kunci lain atau longgarkan filter kategori dan status.')}</p>
                  <button type="button" className="btn btn--primary" onClick={resetFilters}>
                    {t('Reset Filter')}
                  </button>
                </div>
              )}
            </div>

            <div className="admin-foot">
              <div className="admin-foot__note">
                <strong>{t('Catatan penyimpanan')}</strong>
                <p>
                  {t('Katalog disimpan di database server KANA (SQLite) sehingga perubahan langsung terlihat oleh semua pengunjung. Mengembalikan katalog awal akan mengganti semua produk tambahan, hasil edit, dan produk yang dihapus dengan 16 produk contoh; riwayat pesanan tidak terpengaruh karena menyimpan salinan datanya sendiri.')}
                </p>
              </div>
              <button
                type="button"
                className="btn btn--outline"
                onClick={() => setConfirm({ type: 'reset' })}
              >
                <RotateCcw size={16} strokeWidth={1.8} aria-hidden="true" />
                {t('Kembalikan Katalog Awal')}
              </button>
            </div>
          </>
        ) : tab === 'reports' ? (
          <AdminReport
            onOpenOrders={() => changeTab('orders')}
            onNotify={onNotify}
          />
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
                    {t('Cari pesanan')}
                  </label>
                  <input
                    id="admin-order-search"
                    type="search"
                    placeholder={t('Cari no. pesanan, nama, email, produk…')}
                    value={orderQuery}
                    onChange={(event) => setOrderQuery(event.target.value)}
                    autoComplete="off"
                  />
                  {orderQuery ? (
                    <button
                      type="button"
                      className="admin-search__clear"
                      onClick={() => setOrderQuery('')}
                      aria-label={t('Bersihkan pencarian pesanan')}
                    >
                      <X size={16} strokeWidth={2} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                <div className="admin-filters">
                  <label className="admin-select">
                    <span className="sr-only">{t('Filter status pesanan')}</span>
                    <select
                      value={orderStatusFilter}
                      onChange={(event) => setOrderStatusFilter(event.target.value)}
                      aria-label={t('Filter status pesanan')}
                    >
                      <option value="all">{t('Semua status')}</option>
                      {ORDER_STATUS_ORDER.map((status) => (
                        <option key={status} value={status}>
                          {t(ORDER_STATUS_META[status].label)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={15} strokeWidth={1.8} aria-hidden="true" />
                  </label>

                  {orderFiltersActive ? (
                    <button type="button" className="admin-reset-filter" onClick={resetOrderFilters}>
                      {t('Reset filter')}
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="order-filter-chips" role="group" aria-label={t('Saring cepat status pesanan')}>
                <button
                  type="button"
                  className={classNames('order-chip', orderStatusFilter === 'all' && 'is-active')}
                  aria-pressed={orderStatusFilter === 'all'}
                  onClick={() => setOrderStatusFilter('all')}
                >
                  {t('Semua')}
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
                    {t(ORDER_STATUS_META[status].label)}
                    <span className="order-chip__count">{orderSummary[status]}</span>
                  </button>
                ))}
              </div>

              <div className="admin-resultbar">
                <p aria-live="polite">
                  {t('Menampilkan')} <strong>{filteredOrders.length}</strong> {t('dari')}{' '}
                  {orders.length} {t('pesanan')}
                  {orderTokens.length > 0 ? (
                    <>
                      {' '}
                      {t('untuk')} <em>“{orderQuery.trim()}”</em>
                    </>
                  ) : null}
                </p>
                <span className="admin-resultbar__hint">
                  {ordersRefreshing && orders.length > 0
                    ? t('Memuat ulang…')
                    : t('Pesanan terbaru di urutan atas')}
                </span>
              </div>

              {ordersData.error && orders.length > 0 ? (
                <div className="admin-inline-alert" role="alert">
                  <AlertCircle size={17} strokeWidth={1.9} aria-hidden="true" />
                  <span>{t(ordersData.error)}</span>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => loadOrders({ silent: true })}
                    disabled={ordersRefreshing}
                  >
                    {t('Muat Ulang')}
                  </button>
                </div>
              ) : null}

              {ordersData.loading && orders.length === 0 ? (
                <div className="admin-orders-state" role="status" aria-live="polite">
                  <LoaderCircle size={26} strokeWidth={1.8} className="spin" aria-hidden="true" />
                  <strong>{t('Memuat pesanan…')}</strong>
                  <span>{t('Mengambil daftar pesanan terbaru dari server KANA.')}</span>
                </div>
              ) : ordersData.error && orders.length === 0 ? (
                <div className="admin-orders-state admin-orders-state--error" role="alert">
                  <AlertCircle size={28} strokeWidth={1.6} aria-hidden="true" />
                  <strong>{t('Pesanan belum dapat dimuat')}</strong>
                  <span>{t(ordersData.error)}</span>
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => loadOrders()}
                    disabled={ordersRefreshing}
                  >
                    <RefreshCw size={16} strokeWidth={1.9} aria-hidden="true" />
                    {t('Coba Lagi')}
                  </button>
                </div>
              ) : orders.length === 0 ? (
                <div className="admin-empty">
                  <span className="admin-empty__icon" aria-hidden="true">
                    <ShoppingBag size={28} strokeWidth={1.5} />
                  </span>
                  <h2>{t('Belum ada pesanan masuk')}</h2>
                  <p>
                    {t('Pesanan yang dibuat akun User lewat checkout akan muncul di sini, lengkap dengan data pengiriman, item, dan riwayat statusnya. Muat ulang untuk memeriksa pesanan baru.')}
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
                      {t('Muat Ulang Pesanan')}
                    </button>
                  </div>
                </div>
              ) : filteredOrders.length === 0 ? (
                <div className="admin-empty">
                  <span className="admin-empty__icon" aria-hidden="true">
                    <SearchX size={28} strokeWidth={1.5} />
                  </span>
                  <h2>{t('Tidak ada pesanan yang cocok')}</h2>
                  <p>
                    {t('Coba kata kunci lain atau longgarkan filter status. Total ada {n} pesanan di server.', {
                      n: orders.length,
                    })}
                  </p>
                  <button type="button" className="btn btn--primary" onClick={resetOrderFilters}>
                    {t('Reset Filter')}
                  </button>
                </div>
              ) : (
                <ul className="admin-order-list" aria-label={t('Daftar pesanan pelanggan')}>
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
                            <span>{formatOrderDateTime(order.createdAt, locale)}</span>
                          </div>
                          <OrderStatusPill status={order.status} />
                        </div>

                        <div className="admin-order-card__grid">
                          <div className="admin-order-card__col">
                            <span className="admin-order-card__label">{t('Pelanggan')}</span>
                            <strong className="admin-order-card__name">
                              {customer.fullName || t('Tanpa nama')}
                            </strong>
                            <span>{order.account?.email || customer.email || '—'}</span>
                            <span>
                              {[customer.city, customer.province].filter(Boolean).join(', ') || '—'}
                            </span>
                          </div>

                          <div className="admin-order-card__col">
                            <span className="admin-order-card__label">
                              {t('Item')} · {t('{n} unit', { n: order.itemCount })}
                            </span>
                            <ul className="admin-order-card__items">
                              {items.slice(0, 3).map((item, index) => (
                                <li key={`${item.id}-${item.color}-${index}`}>
                                  {item.name} · {item.color} ×{item.qty}
                                </li>
                              ))}
                              {items.length > 3 ? (
                                <li className="admin-order-card__more">
                                  {t('+{n} produk lainnya', { n: items.length - 3 })}
                                </li>
                              ) : null}
                            </ul>
                          </div>

                          <div className="admin-order-card__col admin-order-card__col--total">
                            <span className="admin-order-card__label">{t('Total')}</span>
                            <strong>{formatIDR(order.total)}</strong>
                            <span>
                              {t(order.paymentLabel)} · {t(order.shippingLabel)}
                            </span>
                            <span className={`pay-pill pay-pill--${order.paymentStatus || 'pending'}`}>
                              {paymentStatusText(order.paymentStatus, t)}
                            </span>
                          </div>
                        </div>

                        <div className="admin-order-card__foot">
                          <button
                            type="button"
                            className="admin-act admin-act--detail"
                            onClick={() => openOrderDetail(order)}
                            aria-label={t('Lihat detail pesanan {id}', { id: order.id })}
                          >
                            <Eye size={15} strokeWidth={1.8} aria-hidden="true" />
                            <span>{t('Detail Pesanan')}</span>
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
                                  {t('Memproses…')}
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
                                  {t(ORDER_ACTION_LABEL[forward])}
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
                <strong>{t('Alur pemrosesan pesanan')}</strong>
                <p>
                  {t('Diproses → Dikemas → Dikirim → Selesai. Admin dapat membatalkan pesanan saat masih Diproses atau Dikemas; pembeli hanya dapat membatalkan saat status Diproses. Pembatalan otomatis mengembalikan stok produk. Pembayaran masih disimulasikan — tidak ada transaksi atau pengiriman fisik yang nyata.')}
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
          onConfirmPayment={confirmPayment}
          onNotify={onNotify}
        />
      ) : null}

      {confirm?.type === 'delete' ? (
        <ConfirmDialog
          id="admin-delete"
          eyebrow={t('Hapus Produk')}
          icon={AlertTriangle}
          tone="danger"
          busy={confirmBusy}
          busyLabel={t('Menghapus Produk…')}
          title={
            <>
              {t('Hapus')} <em>{confirm.product.name}</em>?
            </>
          }
          description={
            <>
              {t('Produk akan dihapus dari katalog server dan langsung hilang dari storefront, pencarian, serta tas pembeli yang menyimpannya. Anda masih dapat mengurungkan penghapusan lewat tombol')}{' '}
              <strong>“{t('Urungkan')}”</strong> {t('pada notifikasi setelahnya.')}
            </>
          }
          confirmLabel={t('Ya, Hapus Produk')}
          cancelLabel={t('Batal')}
          onConfirm={handleConfirm}
          onCancel={closeConfirm}
        />
      ) : null}

      {confirm?.type === 'reset' ? (
        <ConfirmDialog
          id="admin-reset"
          eyebrow={t('Katalog Awal')}
          icon={RotateCcw}
          tone="danger"
          busy={confirmBusy}
          busyLabel={t('Mengembalikan Katalog…')}
          title={t('Kembalikan katalog seperti semula?')}
          description={
            <>
              {t('Semua perubahan — produk tambahan, hasil edit, dan produk yang dihapus — akan diganti dengan')}{' '}
              <strong>{t('16 produk contoh KANA')}</strong>{' '}
              {t('beserta harga dan stok awalnya. Riwayat pesanan yang sudah ada tidak ikut terhapus. Tindakan ini tidak dapat diurungkan.')}
            </>
          }
          confirmLabel={t('Ya, Kembalikan Katalog')}
          cancelLabel={t('Batal')}
          onConfirm={handleConfirm}
          onCancel={closeConfirm}
        />
      ) : null}
    </div>
  )
}
