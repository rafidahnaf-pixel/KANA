import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Header from './components/Header'
import Footer from './components/Footer'
import Home from './components/Home'
import Shop from './components/Shop'
import Product from './components/Product'
import Journal from './components/Journal'
import QuickView from './components/QuickView'
import SearchOverlay from './components/SearchOverlay'
import { CartDrawer, MobileMenu, WishlistDrawer } from './components/Drawers'
import BottomNav from './components/BottomNav'
import { useI18n } from './context/I18nContext'
import NotificationsDrawer from './components/NotificationsDrawer'
import { GiftWishlistPage, PassportPage, TrackOrderPage } from './components/FeaturePages'
import CheckoutModal from './components/CheckoutModal'
import { ArticleModal, InfoModal } from './components/ContentModals'
import Toast from './components/Toast'
import Logo from './components/Logo'
import { LoginPage, RegisterPage } from './components/AuthPages'
import AccountPage from './components/AccountPage'
import AdminPage from './components/AdminPage'
import { AdminDenied, AdminRequired, AuthRequired } from './components/GateScreens'
import { MAX_QTY_PER_ITEM, getCategory } from './data/products'
import { INFO_PAGES } from './data/content'
import {
  getDefaultSize,
  getProductSizeConfig,
  isSizeValid,
} from './data/variants'
import { navigate, useRoute } from './hooks'
import { useAuth } from './context/AuthContext'
import { useCatalog } from './context/CatalogContext'
import { api } from './lib/api'
import { formatIDR } from './lib/utils'
import { CART_BASE_KEY, WISHLIST_BASE_KEY, readScopedList, writeScopedList } from './lib/userStorage'

function NotFoundPage() {
  const { t } = useI18n()
  return (
    <div className="container not-found">
      <span className="eyebrow">{t('404 — Halaman Tidak Ditemukan')}</span>
      <h1 className="not-found__title">
        {t('Sepertinya Anda')} <em>{t('tersesat sejenak.')}</em>
      </h1>
      <p>
        {t('Halaman yang Anda cari tidak tersedia atau sudah dipindahkan. Mari kembali ke koleksi kami — ada banyak hal baik yang menunggu.')}
      </p>
      <div className="not-found__actions">
        <a href="#/shop" className="btn btn--primary btn--lg">
          {t('Jelajahi Koleksi')}
        </a>
        <a href="#/" className="btn btn--outline btn--lg">
          {t('Kembali ke Beranda')}
        </a>
      </div>
    </div>
  )
}

const EMPTY_LIST = []

const EMPTY_ORDERS_STATE = { userId: null, list: EMPTY_LIST, loading: false, error: '' }

const EMPTY_NOTIF_STATE = { userId: null, list: EMPTY_LIST, unread: 0, loading: false, error: '' }

const EMPTY_PROFILE_STATE = { userId: null, sizes: null, address: null, loading: false }

function AppBoot({ error = '', onRetry, retrying = false }) {
  const { t, isEn } = useI18n()
  return (
    <div className="app app--boot">
      <main className="boot" aria-live="polite" aria-busy={!error}>
        <div className="boot__inner">
          <Logo light />
          {error ? (
            <>
              <span className="eyebrow boot__eyebrow">{t('Koneksi Terputus')}</span>
              <h1 className="boot__title">
                {t('Koleksi belum dapat')} <em>{t('dimuat.')}</em>
              </h1>
              <p className="boot__text" role="alert">
                {isEn && error ? t(error) : error}
              </p>
              <button type="button" className="btn btn--light btn--lg" onClick={onRetry} disabled={retrying}>
                {retrying ? t('Menghubungkan…') : t('Coba Lagi')}
              </button>
            </>
          ) : (
            <>
              <span className="boot__spinner" aria-hidden="true" />
              <span className="boot__label">{t('Menyiapkan koleksi KANA…')}</span>
            </>
          )}
        </div>
      </main>
    </div>
  )
}

function decodeSegment(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    return ''
  }
}

function loadAccountData(user) {
  if (!user) return { userId: null, cart: EMPTY_LIST, wishlist: EMPTY_LIST }
  // Hanya akun user yang memiliki tas dan wishlist di peramban.
  if (user.role !== 'user') return { userId: user.id, cart: EMPTY_LIST, wishlist: EMPTY_LIST }
  return {
    userId: user.id,
    cart: readScopedList(CART_BASE_KEY, user.id),
    wishlist: readScopedList(WISHLIST_BASE_KEY, user.id),
  }
}

export default function App() {
  const route = useRoute()
  const routeKey = `${route.path}?${route.params.toString()}`
  const cleanPath = route.path !== '/' ? route.path.replace(/\/+$/, '') || '/' : '/'
  const productSlug = cleanPath.startsWith('/product/')
    ? decodeSegment(cleanPath.slice('/product/'.length))
    : ''
  const passportCode = cleanPath.startsWith('/paspor/')
    ? decodeSegment(cleanPath.slice('/paspor/'.length))
    : ''
  const giftToken = cleanPath.startsWith('/hadiah/')
    ? decodeSegment(cleanPath.slice('/hadiah/'.length))
    : ''
  const trackToken = cleanPath.startsWith('/lacak/')
    ? decodeSegment(cleanPath.slice('/lacak/'.length))
    : ''
  const queryString = route.params.toString()
  const currentLocation = `${cleanPath}${queryString ? `?${queryString}` : ''}`

  const { user, authReady, logout } = useAuth()
  const catalog = useCatalog()
  const { t } = useI18n()
  const userId = user?.id ?? null
  const role = user?.role ?? 'guest'
  const canShop = role === 'user'
  const isAdmin = role === 'admin'

  const [panel, setPanel] = useState(null)
  const [quickViewProduct, setQuickViewProduct] = useState(null)
  const [article, setArticle] = useState(null)
  const [infoKey, setInfoKey] = useState(null)
  const [toast, setToast] = useState(null)

  /* ── Data per pengguna: tas & wishlist lokal ─────────────── */
  const [accountData, setAccountData] = useState(() => loadAccountData(user))

  useEffect(() => {
    if (accountData.userId !== userId) setAccountData(loadAccountData(user))
  }, [userId, user, accountData.userId])

  useEffect(() => {
    if (!accountData.userId || accountData.userId !== userId) return
    if (role !== 'user') return
    writeScopedList(CART_BASE_KEY, accountData.userId, accountData.cart)
    writeScopedList(WISHLIST_BASE_KEY, accountData.userId, accountData.wishlist)
  }, [accountData, userId, role])

  const accountReady = accountData.userId === userId && userId !== null
  // Tamu dan Admin tidak memiliki tas/wishlist aktif — storefront hanya untuk peran user.
  const cart = canShop && accountReady ? accountData.cart : EMPTY_LIST
  const wishlist = canShop && accountReady ? accountData.wishlist : EMPTY_LIST

  const setCart = useCallback(
    (updater) => {
      if (!userId) return
      setAccountData((previous) => {
        if (previous.userId !== userId) return previous
        const list = Array.isArray(previous.cart) ? previous.cart : []
        const next = typeof updater === 'function' ? updater(list) : updater
        return { ...previous, cart: Array.isArray(next) ? next : list }
      })
    },
    [userId],
  )

  const setWishlist = useCallback(
    (updater) => {
      if (!userId) return
      setAccountData((previous) => {
        if (previous.userId !== userId) return previous
        const list = Array.isArray(previous.wishlist) ? previous.wishlist : []
        const next = typeof updater === 'function' ? updater(list) : updater
        return { ...previous, wishlist: Array.isArray(next) ? next : list }
      })
    },
    [userId],
  )

  /* ── Riwayat pesanan dari backend (khusus role user) ─────── */
  const [ordersData, setOrdersData] = useState(EMPTY_ORDERS_STATE)

  const fetchOrders = useCallback(async () => {
    if (!userId || role !== 'user') {
      setOrdersData(EMPTY_ORDERS_STATE)
      return
    }
    setOrdersData((previous) => ({
      userId,
      list: previous.userId === userId ? previous.list : EMPTY_LIST,
      loading: true,
      error: '',
    }))
    try {
      const data = await api.get('/api/orders')
      const incoming = Array.isArray(data?.orders) ? data.orders : []
      setOrdersData((previous) => {
        if (previous.userId !== userId) return previous
        const known = new Set(previous.list.map((order) => order.id))
        const merged = [...previous.list, ...incoming.filter((order) => !known.has(order.id))].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )
        return { userId, list: merged, loading: false, error: '' }
      })
    } catch (error) {
      setOrdersData((previous) =>
        previous.userId === userId ? { ...previous, loading: false, error: error.message } : previous,
      )
    }
  }, [userId, role])

  useEffect(() => {
    fetchOrders()
  }, [fetchOrders])

  const ordersReady = canShop && ordersData.userId === userId
  const orders = ordersReady ? ordersData.list : EMPTY_LIST
  const ordersLoading = ordersReady ? ordersData.loading : false
  const ordersError = ordersReady ? ordersData.error : ''

  /* ── Profil ukuran & alamat tersimpan (khusus role user) ─── */
  const [profileData, setProfileData] = useState(EMPTY_PROFILE_STATE)

  const fetchProfile = useCallback(async () => {
    if (!userId || role !== 'user') {
      setProfileData(EMPTY_PROFILE_STATE)
      return
    }
    setProfileData((previous) => ({
      userId,
      sizes: previous.userId === userId ? previous.sizes : null,
      address: previous.userId === userId ? previous.address : null,
      loading: true,
    }))
    try {
      const data = await api.get('/api/profile')
      setProfileData({
        userId,
        sizes: data?.sizes || null,
        address: data?.address || null,
        loading: false,
      })
    } catch {
      setProfileData((previous) =>
        previous.userId === userId
          ? { ...previous, loading: false }
          : { userId, sizes: null, address: null, loading: false },
      )
    }
  }, [userId, role])

  useEffect(() => {
    fetchProfile()
  }, [fetchProfile])

  const profileReady = canShop && profileData.userId === userId
  const sizes = profileReady ? profileData.sizes : null
  const savedAddress = profileReady ? profileData.address : null
  const sizesLoading = Boolean(profileReady && profileData.loading && !profileData.sizes)

  /* ── Notifikasi in-app (polling ringan + segarkan saat panel dibuka) ── */
  const [notifData, setNotifData] = useState(EMPTY_NOTIF_STATE)

  const fetchNotifications = useCallback(
    async ({ silent = false } = {}) => {
      if (!userId) {
        setNotifData(EMPTY_NOTIF_STATE)
        return
      }
      if (!silent) {
        setNotifData((previous) =>
          previous.userId === userId
            ? { ...previous, loading: true, error: '' }
            : { userId, list: EMPTY_LIST, unread: 0, loading: true, error: '' },
        )
      }
      try {
        const data = await api.get('/api/notifications')
        setNotifData({
          userId,
          list: Array.isArray(data?.notifications) ? data.notifications : [],
          unread: Number(data?.unread) || 0,
          loading: false,
          error: '',
        })
      } catch (error) {
        setNotifData((previous) =>
          previous.userId === userId
            ? { ...previous, loading: false, error: error.message || t('Notifikasi belum dapat dimuat.') }
            : previous,
        )
      }
    },
    [userId, t],
  )

  useEffect(() => {
    if (!userId) {
      setNotifData(EMPTY_NOTIF_STATE)
      return undefined
    }
    fetchNotifications()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') fetchNotifications({ silent: true })
    }, 30000)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') fetchNotifications({ silent: true })
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [userId, fetchNotifications])

  useEffect(() => {
    if (panel === 'notifications' && userId) fetchNotifications({ silent: true })
  }, [panel, userId, fetchNotifications])

  const notifReady = Boolean(userId) && notifData.userId === userId
  const notifications = notifReady ? notifData.list : EMPTY_LIST
  const unreadCount = notifReady ? notifData.unread : 0
  const notificationsLoading = notifReady ? notifData.loading : false
  const notificationsError = notifReady ? notifData.error : ''

  const handleReadNotification = useCallback(
    async (item) => {
      if (!userId || !item || item.read) return
      setNotifData((previous) => {
        if (previous.userId !== userId) return previous
        const wasUnread = previous.list.some((entry) => entry.id === item.id && !entry.read)
        return {
          ...previous,
          unread: wasUnread ? Math.max(0, previous.unread - 1) : previous.unread,
          list: previous.list.map((entry) =>
            entry.id === item.id
              ? { ...entry, read: true, readAt: entry.readAt || new Date().toISOString() }
              : entry,
          ),
        }
      })
      try {
        const data = await api.post(`/api/notifications/${item.id}/read`, {})
        setNotifData((previous) =>
          previous.userId === userId
            ? {
                ...previous,
                unread: typeof data?.unread === 'number' ? data.unread : previous.unread,
                list: previous.list.map((entry) =>
                  entry.id === item.id && data?.notification ? data.notification : entry,
                ),
              }
            : previous,
        )
      } catch {
        // Gagal menandai satu notifikasi tidak menghalangi navigasi — sinkronkan ulang diam-diam.
        fetchNotifications({ silent: true })
      }
    },
    [userId, fetchNotifications],
  )

  const handleReadAllNotifications = useCallback(async () => {
    if (!userId) return
    const now = new Date().toISOString()
    setNotifData((previous) =>
      previous.userId === userId
        ? {
            ...previous,
            unread: 0,
            list: previous.list.map((entry) =>
              entry.read ? entry : { ...entry, read: true, readAt: now },
            ),
          }
        : previous,
    )
    try {
      await api.post('/api/notifications/read-all', {})
    } catch {
      fetchNotifications({ silent: true })
    }
  }, [userId, fetchNotifications])

  /* ── Daftar tunggu restock & pantau harga (khusus role user) ── */
  const [watches, setWatches] = useState(EMPTY_LIST)
  const watchBusyRef = useRef(new Set())

  // Target harga dapat berubah di server (mis. setelah notifikasi harga turun),
  // jadi daftar pemantauan disegarkan saat berpindah halaman dan saat lonceng dibuka.
  const fetchWatches = useCallback(async () => {
    if (!canShop || !userId) return
    try {
      const data = await api.get('/api/watches')
      setWatches(Array.isArray(data?.watches) ? data.watches : [])
    } catch {
      // Pertahankan daftar sebelumnya; pengguna tetap bisa mengubah pemantauan dari halaman produk.
    }
  }, [canShop, userId])

  useEffect(() => {
    if (!canShop || !userId) {
      setWatches(EMPTY_LIST)
      return
    }
    fetchWatches()
  }, [canShop, userId, fetchWatches])

  useEffect(() => {
    if (panel === 'notifications') fetchWatches()
  }, [panel, fetchWatches])

  const refreshCatalog = catalog.refresh

  const [bootRetrying, setBootRetrying] = useState(false)
  const toastTimer = useRef(null)
  const firstRoute = useRef(true)

  /* ── Derived cart & wishlist ─────────────────────────────── */
  const cartItems = useMemo(
    () =>
      cart
        .map((item) => {
          const product = catalog.getById(item.productId)
          if (!product) return null
          const stockLimit = Math.min(MAX_QTY_PER_ITEM, Math.max(0, product.stock))
          if (stockLimit < 1) return null
          const color = product.colors.some((option) => option.name === item.color)
            ? item.color
            : product.colors[0].name
          // Produk bervarian ukuran (jam, cincin, gelang, kalung) selalu membawa ukuran valid.
          const sizeConfig = getProductSizeConfig(product)
          const size =
            sizeConfig.options.length > 0
              ? isSizeValid(product, item.size)
                ? String(item.size)
                : getDefaultSize(product, sizes)
              : ''
          const qty = Math.min(stockLimit, Math.max(1, Math.floor(Number(item.qty)) || 1))
          return {
            key: `${product.id}::${color}::${size}`,
            productId: product.id,
            color,
            size,
            qty,
            product,
          }
        })
        .filter(Boolean),
    [cart, catalog, sizes],
  )

  const subtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.product.price * item.qty, 0),
    [cartItems],
  )

  const cartCount = useMemo(() => cartItems.reduce((sum, item) => sum + item.qty, 0), [cartItems])

  const wishlistProducts = useMemo(
    () => wishlist.map((id) => catalog.getById(id)).filter(Boolean),
    [wishlist, catalog],
  )
  const wishlistCount = wishlistProducts.length

  const infoPage = infoKey ? INFO_PAGES[infoKey] : null

  /* ── Toast ───────────────────────────────────────────────── */
  const dismissToast = useCallback(() => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    setToast(null)
  }, [])

  const showToast = useCallback((message, options = {}) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    setToast({
      id: Date.now(),
      message,
      actionLabel: options.actionLabel || null,
      onAction: options.onAction || null,
    })
    toastTimer.current = window.setTimeout(() => setToast(null), options.duration || 4000)
  }, [])

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
    },
    [],
  )

  /* ── Sambutan saat masuk / daftar ────────────────────────── */
  const previousUserRef = useRef(userId)
  useEffect(() => {
    if (previousUserRef.current === userId) return
    previousUserRef.current = userId
    if (userId && user) {
      showToast(`Selamat datang, ${user.name.split(' ')[0]}! Anda masuk sebagai ${user.role === 'admin' ? 'Admin' : 'User'}.`)
    }
  }, [userId, user, showToast])

  /* ── Overlay helpers ─────────────────────────────────────── */
  const closeAllOverlays = useCallback(() => {
    setPanel(null)
    setQuickViewProduct(null)
    setArticle(null)
    setInfoKey(null)
  }, [])

  const openPanel = useCallback((next) => {
    setQuickViewProduct(null)
    setArticle(null)
    setInfoKey(null)
    setPanel(next)
  }, [])

  const togglePanel = useCallback(
    (next) => {
      if ((next === 'cart' || next === 'wishlist') && !canShop) return
      setQuickViewProduct(null)
      setArticle(null)
      setInfoKey(null)
      setPanel((current) => (current === next ? null : next))
    },
    [canShop],
  )

  const openQuickView = useCallback((product) => {
    setPanel(null)
    setArticle(null)
    setInfoKey(null)
    setQuickViewProduct(product)
  }, [])

  const openArticle = useCallback((nextArticle) => {
    setPanel(null)
    setQuickViewProduct(null)
    setInfoKey(null)
    setArticle(nextArticle)
  }, [])

  const openInfo = useCallback((key) => {
    if (!INFO_PAGES[key]) return
    setPanel(null)
    setQuickViewProduct(null)
    setArticle(null)
    setInfoKey(key)
  }, [])

  /* ── Body scroll lock when an overlay is open ────────────── */
  const anyOverlay = Boolean(panel || quickViewProduct || article || infoPage)

  useEffect(() => {
    if (!anyOverlay) return undefined
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
    const previousOverflow = document.body.style.overflow
    const previousPadding = document.body.style.paddingRight
    document.body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) document.body.style.paddingRight = `${scrollbarWidth}px`
    return () => {
      document.body.style.overflow = previousOverflow
      document.body.style.paddingRight = previousPadding
    }
  }, [anyOverlay])

  /* ── On route change: close overlays, scroll top, refresh store data ── */
  useEffect(() => {
    if (firstRoute.current) {
      firstRoute.current = false
      return
    }
    closeAllOverlays()
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
    // Perubahan stok/harga oleh Admin atau tautan notifikasi langsung tercermin di halaman tujuan.
    if (!isAdmin) refreshCatalog().catch(() => {})
    if (canShop) fetchWatches()
  }, [routeKey, closeAllOverlays, refreshCatalog, isAdmin, canShop, fetchWatches])

  /* ── Document title ──────────────────────────────────────── */
  useEffect(() => {
    let title = t('KANA — Aksesori untuk Kehidupan yang Diperhatikan')
    if (cleanPath === '/shop') {
      const category = getCategory(route.params.get('category') || '')
      const query = route.params.get('q')
      title = category
        ? `${t(category.label)} — KANA`
        : query
          ? t('Hasil pencarian “{q}” — KANA', { q: query })
          : t('Semua Produk — KANA')
    } else if (cleanPath.startsWith('/product/')) {
      const product = catalog.getBySlug(productSlug)
      title = product ? `${product.name} — KANA` : t('Produk tidak ditemukan — KANA')
    } else if (cleanPath === '/journal') {
      title = t('Jurnal — KANA')
    } else if (cleanPath === '/masuk') {
      title = t('Masuk — KANA')
    } else if (cleanPath === '/daftar') {
      title = t('Daftar Akun — KANA')
    } else if (cleanPath === '/akun') {
      title = user ? t('Akun Saya — KANA') : t('Masuk untuk Melihat Akun — KANA')
    } else if (cleanPath === '/admin') {
      title = isAdmin ? t('Dasbor Admin — KANA') : t('Area Admin — KANA')
    } else if (cleanPath.startsWith('/paspor/')) {
      title = t('Paspor Produk — KANA')
    } else if (cleanPath.startsWith('/hadiah/')) {
      title = t('Wishlist Hadiah — KANA')
    } else if (cleanPath.startsWith('/lacak/')) {
      title = t('Lacak Pesanan — KANA')
    } else if (cleanPath !== '/') {
      title = t('Halaman tidak ditemukan — KANA')
    }
    document.title = title
  }, [cleanPath, routeKey, route.params, productSlug, catalog, user, isAdmin, t])

  /* ── Role-aware shopping prompts ─────────────────────────── */
  const promptShopAccess = useCallback(
    (action = t('menambahkan produk ke tas')) => {
      if (role === 'admin') {
        showToast(t('Akun Admin hanya mengelola katalog. Masuk sebagai user untuk berbelanja.'), {
          actionLabel: t('Dasbor Admin'),
          onAction: () => navigate('/admin'),
          duration: 5200,
        })
        return
      }
      const skipNext = cleanPath === '/masuk' || cleanPath === '/daftar'
      const next = skipNext || cleanPath === '/' ? '' : currentLocation
      showToast(t('Masuk sebagai user untuk {action}.', { action }), {
        actionLabel: t('Masuk'),
        onAction: () => navigate(`/masuk${next ? `?next=${encodeURIComponent(next)}` : ''}`),
        duration: 6000,
      })
    },
    [role, showToast, cleanPath, currentLocation, t],
  )

  /* ── Pantauan stok/harga (khusus role user) ──────────────── */
  const handleWatchToggle = useCallback(
    async (product, kind, targetPrice) => {
      if (!canShop) {
        promptShopAccess(
          kind === 'stock' ? t('mendaftar daftar tunggu restock') : t('memantau harga produk'),
        )
        return
      }
      if (!product?.id) return
      const key = `${product.id}:${kind}`
      if (watchBusyRef.current.has(key)) return
      watchBusyRef.current.add(key)
      const existing = watches.find((watch) => watch.productId === product.id && watch.kind === kind)
      try {
        if (existing) {
          const data = await api.delete('/api/watches', { body: { productId: product.id, kind } })
          setWatches(Array.isArray(data?.watches) ? data.watches : [])
          showToast(
            kind === 'stock'
              ? t('Daftar tunggu restock {name} dibatalkan.', { name: product.name })
              : t('Pantauan harga {name} dibatalkan.', { name: product.name }),
          )
        } else {
          const data = await api.put('/api/watches', {
            productId: product.id,
            kind,
            ...(kind === 'price' ? { targetPrice: targetPrice ?? product.price } : {}),
          })
          setWatches(Array.isArray(data?.watches) ? data.watches : [])
          showToast(
            kind === 'stock'
              ? t('Kami akan mengabari lewat lonceng notifikasi saat {name} tersedia kembali.', { name: product.name })
              : t('Harga {name} dipantau. Kabar dikirim bila turun di bawah {price}.', {
                  name: product.name,
                  price: formatIDR(data?.watch?.targetPrice ?? product.price),
                }),
          )
        }
      } catch (error) {
        showToast(error.message || t('Pantauan belum dapat diperbarui. Silakan coba lagi.'))
        if (error?.status === 409) catalog.refresh().catch(() => {})
      } finally {
        watchBusyRef.current.delete(key)
      }
    },
    [canShop, promptShopAccess, watches, showToast, catalog, t],
  )

  /* ── Profil ukuran, alamat tersimpan, tautan lacak ───────── */
  const handleSaveSizes = useCallback(
    async (payload) => {
      if (!canShop) return { ok: false, error: t('Profil ukuran hanya tersedia untuk akun user.') }
      try {
        const data = await api.put('/api/profile/sizes', payload)
        setProfileData((previous) =>
          previous.userId === userId ? { ...previous, sizes: data?.sizes || null } : previous,
        )
        return { ok: true, sizes: data?.sizes || null }
      } catch (error) {
        return {
          ok: false,
          error: error.message || t('Profil ukuran belum dapat disimpan.'),
          errors:
            error?.data?.errors && typeof error.data.errors === 'object' ? error.data.errors : null,
        }
      }
    },
    [canShop, userId, t],
  )

  const handleClearAddress = useCallback(async () => {
    if (!canShop) return { ok: false, error: t('Alamat tersimpan hanya tersedia untuk akun user.') }
    try {
      const data = await api.delete('/api/profile/address')
      setProfileData((previous) =>
        previous.userId === userId ? { ...previous, address: data?.address || null } : previous,
      )
      return { ok: true, address: data?.address || null }
    } catch (error) {
      return { ok: false, error: error.message || t('Alamat tersimpan belum dapat dihapus.') }
    }
  }, [canShop, userId, t])

  const handleAddressSaved = useCallback(
    (address) => {
      setProfileData((previous) => (previous.userId === userId ? { ...previous, address } : previous))
    },
    [userId],
  )

  const handleShareOrder = useCallback(
    async (orderId, payload) => {
      if (!canShop || !orderId) return { ok: false, error: t('Pesanan tidak ditemukan.') }
      try {
        const data = await api.put(`/api/orders/${encodeURIComponent(orderId)}/share`, {
          enabled: Boolean(payload?.enabled),
          regenerate: Boolean(payload?.regenerate),
        })
        const updated = data.order
        setOrdersData((previous) =>
          previous.userId === userId
            ? {
                ...previous,
                list: previous.list.map((order) => (order.id === updated.id ? updated : order)),
              }
            : previous,
        )
        return { ok: true, order: updated }
      } catch (error) {
        return { ok: false, error: error.message || t('Tautan lacak tidak dapat diperbarui.') }
      }
    },
    [canShop, userId, t],
  )

  /* ── Cart operations ─────────────────────────────────────── */
  const addToCart = useCallback(
    (product, color, qty = 1, options = {}) => {
      if (!canShop) {
        promptShopAccess(t('menambahkan produk ke tas'))
        return
      }
      const { openDrawer = false, silent = false, size: requestedSize = '' } = options
      const fresh = catalog.getById(product.id)
      if (!fresh) {
        showToast(t('Produk ini sudah tidak tersedia di katalog.'))
        return
      }
      const stock = Math.max(0, fresh.stock)
      if (stock < 1) {
        showToast(t('Stok {name} sedang habis.', { name: fresh.name }))
        return
      }
      const limit = Math.min(MAX_QTY_PER_ITEM, stock)
      const validColor = fresh.colors.some((option) => option.name === color)
        ? color
        : fresh.colors[0].name
      const sizeConfig = getProductSizeConfig(fresh)
      const validSize =
        sizeConfig.options.length > 0
          ? isSizeValid(fresh, requestedSize)
            ? String(requestedSize)
            : getDefaultSize(fresh, sizes)
          : ''
      const amount = Math.max(1, Math.floor(Number(qty)) || 1)
      const inCartForProduct = (list) =>
        list
          .filter((item) => item.productId === fresh.id)
          .reduce((sum, item) => sum + Math.max(0, Math.floor(Number(item.qty)) || 0), 0)
      const currentProductQty = inCartForProduct(cart)
      const remaining = limit - currentProductQty

      if (remaining <= 0) {
        showToast(
          limit < MAX_QTY_PER_ITEM
            ? t('Stok {name} tersisa {n} unit.', { name: fresh.name, n: limit })
            : t('Maksimal {max} unit untuk {name} dalam satu pesanan.', { max: MAX_QTY_PER_ITEM, name: fresh.name }),
        )
        return
      }

      const addAmount = Math.min(amount, remaining)
      const capped = amount > remaining

      setCart((previous) => {
        const found = previous.find(
          (item) =>
            item.productId === fresh.id &&
            item.color === validColor &&
            (item.size || '') === validSize,
        )
        if (found) {
          const foundQty = Math.max(0, Math.floor(Number(found.qty)) || 0)
          return previous.map((item) =>
            item === found ? { ...item, qty: foundQty + addAmount } : item,
          )
        }
        return [
          ...previous,
          { productId: fresh.id, color: validColor, size: validSize, qty: addAmount },
        ]
      })

      if (openDrawer) {
        setQuickViewProduct(null)
        setArticle(null)
        setInfoKey(null)
        setPanel('cart')
        return
      }

      if (!silent) {
        showToast(
          capped
            ? limit < MAX_QTY_PER_ITEM
              ? t('Jumlah {name} disesuaikan dengan stok tersisa ({n} unit).', { name: fresh.name, n: limit })
              : t('Jumlah {name} dibatasi {max} unit per pesanan.', { name: fresh.name, max: MAX_QTY_PER_ITEM })
            : t('{name} ditambahkan ke tas.', { name: fresh.name }),
          {
            actionLabel: t('Lihat Tas'),
            onAction: () => openPanel('cart'),
          },
        )
      }
    },
    [canShop, promptShopAccess, catalog, cart, setCart, showToast, openPanel, sizes, t],
  )

  const updateCartQty = useCallback(
    (productId, color, size, nextQty) => {
      const product = catalog.getById(productId)
      const limit = product ? Math.min(MAX_QTY_PER_ITEM, Math.max(1, product.stock)) : MAX_QTY_PER_ITEM
      const otherQty = cart
        .filter((item) => item.productId === productId && !(item.color === color && (item.size || '') === (size || '')))
        .reduce((sum, item) => sum + (Math.max(0, Math.floor(Number(item.qty)) || 0)), 0)
      const effectiveLimit = Math.max(1, limit - otherQty)
      const qty = Math.min(effectiveLimit, Math.max(1, Math.floor(nextQty) || 1))
      setCart((previous) =>
        previous.map((item) =>
          item.productId === productId &&
          item.color === color &&
          (item.size || '') === (size || '')
            ? { ...item, size: size || '', qty }
            : item,
        ),
      )
    },
    [cart, catalog, setCart],
  )

  const removeFromCart = useCallback(
    (productId, color, size = '') => {
      const normalizedSize = size || ''
      const removed = cart.find(
        (item) =>
          item.productId === productId &&
          item.color === color &&
          (item.size || '') === normalizedSize,
      )
      setCart((previous) =>
        previous.filter(
          (item) =>
            !(
              item.productId === productId &&
              item.color === color &&
              (item.size || '') === normalizedSize
            ),
        ),
      )
      const product = catalog.getById(productId)
      if (product && removed) {
        const removedQty = removed.qty
        const removedSize = removed.size || ''
        showToast(t('{name} dihapus dari tas.', { name: product.name }), {
          actionLabel: t('Urungkan'),
          duration: 5500,
          onAction: () =>
            setCart((previous) => {
              if (
                previous.some(
                  (item) =>
                    item.productId === productId &&
                    item.color === color &&
                    (item.size || '') === normalizedSize,
                )
              ) {
                return previous
              }
              return [...previous, { ...removed, size: removedSize, qty: removedQty }]
            }),
        })
      }
    },
    [cart, catalog, setCart, showToast, t],
  )

  /* ── Wishlist operations ─────────────────────────────────── */
  const toggleWishlist = useCallback(
    (product) => {
      if (!canShop) {
        promptShopAccess(t('menyimpan produk ke wishlist'))
        return
      }
      const exists = wishlist.includes(product.id)
      setWishlist((previous) =>
        exists ? previous.filter((id) => id !== product.id) : [...previous, product.id],
      )
      showToast(
        exists
          ? t('{name} dihapus dari wishlist.', { name: product.name })
          : t('{name} disimpan ke wishlist.', { name: product.name }),
        exists
          ? {}
          : { actionLabel: t('Lihat Wishlist'), onAction: () => openPanel('wishlist') },
      )
    },
    [canShop, promptShopAccess, wishlist, setWishlist, showToast, openPanel, t],
  )

  const removeFromWishlist = useCallback(
    (productId) => {
      const product = catalog.getById(productId)
      setWishlist((previous) => previous.filter((id) => id !== productId))
      if (product) showToast(t('{name} dihapus dari wishlist.', { name: product.name }))
    },
    [catalog, setWishlist, showToast, t],
  )

  /* ── Handlers ────────────────────────────────────────────── */
  const handleQuickAdd = useCallback(
    (product) => addToCart(product, product.colors[0].name, 1),
    [addToCart],
  )

  const handlePurchaseAdd = useCallback(
    (product, color, qty, size = '') =>
      addToCart(product, color, qty, { openDrawer: true, silent: true, size }),
    [addToCart],
  )

  const handleWishlistAddToCart = useCallback(
    (product) => addToCart(product, product.colors[0].name, 1),
    [addToCart],
  )

  /* Wishlist hadiah: pembeli yang masuk lewat tautan hadiah langsung mendapat produk di tas. */
  const handleGiftBuy = useCallback(
    (product) => {
      if (!product) return
      if (!canShop) {
        promptShopAccess(t('membelikan hadiah dari wishlist'))
        return
      }
      addToCart(product, product.colors[0].name, 1, { openDrawer: true, silent: true })
    },
    [canShop, promptShopAccess, addToCart, t],
  )

  const handleGiftAutoAdd = useCallback(
    (product) => {
      if (!product || !canShop) return
      addToCart(product, product.colors[0].name, 1, { openDrawer: true, silent: true })
    },
    [canShop, addToCart],
  )

  const handleOpenCheckout = useCallback(() => {
    if (!canShop || cartItems.length === 0) return
    setPanel('checkout')
  }, [canShop, cartItems.length])

  /* Pesanan dibuat di backend: server memvalidasi harga/stok, menghitung total,
     menyimpan pesanan, dan mengurangi stok dalam satu transaksi. */
  const handleOrderPlaced = useCallback(
    async (payload) => {
      if (!canShop) {
        return { ok: false, error: t('Hanya akun User yang dapat membuat pesanan.') }
      }
      try {
        const data = await api.post('/api/orders', payload)
        const order = data.order
        setOrdersData((previous) => {
          const baseList = previous.userId === userId ? previous.list : EMPTY_LIST
          return {
            userId,
            list: [order, ...baseList.filter((item) => item.id !== order.id)],
            loading: false,
            error: '',
          }
        })
        setCart([])
        catalog.refresh().catch(() => {})
        fetchNotifications({ silent: true })
        return { ok: true, order }
      } catch (error) {
        if (error?.status === 409) {
          catalog.refresh().catch(() => {})
          fetchOrders()
        }
        return {
          ok: false,
          error: error.message || t('Pesanan tidak dapat dibuat. Silakan coba lagi.'),
          errors: error?.data?.errors && typeof error.data.errors === 'object' ? error.data.errors : null,
          code: error?.data?.code || null,
        }
      }
    },
    [canShop, userId, setCart, catalog, fetchOrders, fetchNotifications, t],
  )

  const handleCancelOrder = useCallback(
    async (orderId) => {
      if (!canShop || !orderId) return { ok: false, error: t('Pesanan tidak ditemukan.') }
      try {
        const data = await api.post(`/api/orders/${encodeURIComponent(orderId)}/cancel`)
        const updated = data.order
        setOrdersData((previous) =>
          previous.userId === userId
            ? {
                ...previous,
                list: previous.list.map((order) => (order.id === updated.id ? updated : order)),
              }
            : previous,
        )
        catalog.refresh().catch(() => {})
        fetchNotifications({ silent: true })
        showToast(
          t('Pesanan {id} dibatalkan. Stok produk telah dikembalikan dan paspor produk terkait dinonaktifkan.', {
            id: updated.id,
          }),
        )
        return { ok: true, order: updated }
      } catch (error) {
        const message = error.message || t('Pesanan tidak dapat dibatalkan.')
        // Status mungkin baru diubah Admin (mis. sudah Dikemas) — sinkronkan ulang.
        if (error?.status === 409 || error?.status === 404) {
          fetchOrders()
          catalog.refresh().catch(() => {})
        }
        showToast(message)
        return { ok: false, error: message }
      }
    },
    [canShop, userId, catalog, fetchOrders, fetchNotifications, showToast, t],
  )

  const handleContinueShopping = useCallback(() => {
    setPanel(null)
    navigate('/shop')
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [])

  const handleLogoClick = useCallback(
    (event) => {
      if (cleanPath === '/') {
        event.preventDefault()
        setPanel(null)
        window.scrollTo({ top: 0, left: 0, behavior: 'smooth' })
      }
    },
    [cleanPath],
  )

  const handleLogout = useCallback(
    async (options = {}) => {
      const redirect = typeof options.redirect === 'string' ? options.redirect : null
      closeAllOverlays()
      await logout()
      if (redirect) navigate(redirect)
      else if (cleanPath === '/admin' || cleanPath === '/akun') navigate('/')
      showToast('Anda telah keluar dari akun.')
    },
    [logout, closeAllOverlays, cleanPath, showToast],
  )

  const handleRetryBoot = useCallback(async () => {
    setBootRetrying(true)
    try {
      await catalog.refresh()
    } catch {
      // Pesan galat dari CatalogContext ditampilkan di layar boot.
    } finally {
      setBootRetrying(false)
    }
  }, [catalog])

  /* ── Layar tunggu saat sesi & katalog pertama dimuat ─────── */
  if (!authReady || !catalog.ready) {
    return (
      <AppBoot
        error={authReady ? catalog.error : ''}
        onRetry={handleRetryBoot}
        retrying={bootRetrying}
      />
    )
  }

  /* ── Page rendering ──────────────────────────────────────── */
  let page = null
  if (cleanPath === '/') {
    page = (
      <Home
        wishlist={wishlist}
        onToggleWishlist={toggleWishlist}
        onQuickView={openQuickView}
        onQuickAdd={handleQuickAdd}
        onOpenInfo={openInfo}
        onOpenArticle={openArticle}
      />
    )
  } else if (cleanPath === '/shop') {
    page = (
      <Shop
        route={route}
        wishlist={wishlist}
        onToggleWishlist={toggleWishlist}
        onQuickView={openQuickView}
        onQuickAdd={handleQuickAdd}
        onOpenInfo={openInfo}
      />
    )
  } else if (cleanPath.startsWith('/product/')) {
    page = (
      <Product
        slug={productSlug}
        wishlist={wishlist}
        onToggleWishlist={toggleWishlist}
        onAddToCart={handlePurchaseAdd}
        onQuickView={openQuickView}
        onQuickAdd={handleQuickAdd}
        onWatchToggle={handleWatchToggle}
        watches={watches}
        sizes={sizes}
      />
    )
  } else if (cleanPath.startsWith('/paspor/')) {
    page = <PassportPage code={passportCode} />
  } else if (cleanPath.startsWith('/hadiah/')) {
    page = (
      <GiftWishlistPage
        token={giftToken}
        route={route}
        role={role}
        canShop={canShop}
        onBuy={handleGiftBuy}
        onAutoAdd={handleGiftAutoAdd}
      />
    )
  } else if (cleanPath.startsWith('/lacak/')) {
    page = <TrackOrderPage token={trackToken} />
  } else if (cleanPath === '/journal') {
    page = <Journal onOpenArticle={openArticle} onOpenInfo={openInfo} />
  } else if (cleanPath === '/masuk') {
    page = <LoginPage route={route} />
  } else if (cleanPath === '/daftar') {
    page = <RegisterPage route={route} />
  } else if (cleanPath === '/akun') {
    page = user ? (
      <AccountPage
        user={user}
        route={route}
        orders={orders}
        ordersLoading={ordersLoading}
        ordersError={ordersError}
        onRetryOrders={fetchOrders}
        onCancelOrder={handleCancelOrder}
        onLogout={handleLogout}
        wishlist={canShop ? wishlist : EMPTY_LIST}
        wishlistProducts={canShop ? wishlistProducts : EMPTY_LIST}
        sizes={sizes}
        sizesLoading={sizesLoading}
        savedAddress={savedAddress}
        onSaveSizes={handleSaveSizes}
        onClearAddress={handleClearAddress}
        onShareOrder={handleShareOrder}
        onNotify={showToast}
      />
    ) : (
      <AuthRequired next="/akun" />
    )
  } else if (cleanPath === '/admin') {
    page = isAdmin ? (
      <AdminPage user={user} route={route} onNotify={showToast} />
    ) : user ? (
      <AdminDenied user={user} onLogout={handleLogout} />
    ) : (
      <AdminRequired />
    )
  } else {
    page = <NotFoundPage />
  }

  return (
    <div className="app">
      <a
        href="#main-content"
        className="skip-link"
        onClick={(event) => {
          event.preventDefault()
          const main = document.getElementById('main-content')
          if (main) {
            main.focus({ preventScroll: true })
            main.scrollIntoView({ block: 'start' })
          }
        }}
      >
        {t('Lewati ke konten utama')}
      </a>

      <Header
        route={route}
        cartCount={cartCount}
        wishlistCount={wishlistCount}
        unreadCount={unreadCount}
        onOpen={togglePanel}
        onLogoClick={handleLogoClick}
        menuOpen={panel === 'menu'}
        notificationsOpen={panel === 'notifications'}
        onLogout={handleLogout}
      />

      <main id="main-content" tabIndex={-1}>
        {page}
      </main>

      <Footer onOpenInfo={openInfo} onLogoClick={handleLogoClick} />

      <BottomNav
        route={route}
        role={role}
        cartCount={cartCount}
        wishlistCount={wishlistCount}
        unreadCount={unreadCount}
        onOpen={togglePanel}
      />

      {/* ── Overlays ─────────────────────────────────────────── */}
      {panel === 'menu' ? (
        <MobileMenu
          onClose={() => setPanel(null)}
          onOpenInfo={openInfo}
          onLogout={handleLogout}
          onSearch={() => openPanel('search')}
        />
      ) : null}

      {panel === 'search' ? <SearchOverlay onClose={() => setPanel(null)} /> : null}

      {panel === 'notifications' && user ? (
        <NotificationsDrawer
          items={notifications}
          unread={unreadCount}
          loading={notificationsLoading}
          error={notificationsError}
          onClose={() => setPanel(null)}
          onRead={handleReadNotification}
          onReadAll={handleReadAllNotifications}
          onRetry={() => fetchNotifications()}
        />
      ) : null}

      {panel === 'wishlist' && canShop ? (
        <WishlistDrawer
          items={wishlistProducts}
          onClose={() => setPanel(null)}
          onRemove={removeFromWishlist}
          onAddToCart={handleWishlistAddToCart}
        />
      ) : null}

      {panel === 'cart' && canShop ? (
        <CartDrawer
          items={cartItems}
          subtotal={subtotal}
          onClose={() => setPanel(null)}
          onUpdateQty={updateCartQty}
          onRemove={removeFromCart}
          onCheckout={handleOpenCheckout}
        />
      ) : null}

      {panel === 'checkout' && canShop ? (
        <CheckoutModal
          user={user}
          items={cartItems}
          subtotal={subtotal}
          savedAddress={savedAddress}
          onAddressSaved={handleAddressSaved}
          onClose={() => setPanel(null)}
          onOrderPlaced={handleOrderPlaced}
          onContinueShopping={handleContinueShopping}
        />
      ) : null}

      {quickViewProduct ? (
        <QuickView
          product={quickViewProduct}
          wished={wishlist.includes(quickViewProduct.id)}
          onClose={() => setQuickViewProduct(null)}
          onAdd={handlePurchaseAdd}
          onToggleWishlist={toggleWishlist}
          onWatchToggle={handleWatchToggle}
          watches={watches}
          sizes={sizes}
        />
      ) : null}

      {article ? <ArticleModal article={article} onClose={() => setArticle(null)} /> : null}

      {infoPage ? <InfoModal page={infoPage} onClose={() => setInfoKey(null)} /> : null}

      {toast ? (
        <Toast
          key={toast.id}
          toast={{
            ...toast,
            onAction: toast.onAction
              ? () => {
                  dismissToast()
                  toast.onAction()
                }
              : null,
          }}
          onDismiss={dismissToast}
        />
      ) : null}
    </div>
  )
}
