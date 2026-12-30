import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Bell,
  ChevronDown,
  Heart,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingBag,
  Sparkles,
  UserRound,
} from 'lucide-react'
import Logo from './Logo'
import LanguageToggle from './LanguageToggle'
import { buildShopUrl, useEscape } from '../hooks'
import { useAuth } from '../context/AuthContext'
import { useCatalog } from '../context/CatalogContext'
import { useI18n } from '../context/I18nContext'

const NAV_LINKS = [
  { key: 'new', label: 'Baru', href: buildShopUrl({ sort: 'newest' }) },
  { key: 'watches', label: 'Jam Tangan', href: buildShopUrl({ category: 'watches' }) },
  { key: 'bags', label: 'Tas', href: buildShopUrl({ category: 'bags' }) },
  { key: 'eyewear', label: 'Kacamata', href: buildShopUrl({ category: 'eyewear' }) },
  { key: 'jewelry', label: 'Perhiasan', href: buildShopUrl({ category: 'jewelry' }) },
  { key: 'journal', label: 'Jurnal', href: '/journal' },
]

const AUTH_PATHS = ['/masuk', '/daftar']

function resolveActiveKey(path, params, getBySlug) {
  if (path === '/journal') return 'journal'
  if (path.startsWith('/product/')) {
    const slug = path.replace('/product/', '')
    return getBySlug(slug)?.category ?? ''
  }
  if (path === '/shop') {
    const category = params.get('category')
    if (category) return category
    if (params.get('sort') === 'newest' && !params.get('q')) return 'new'
  }
  return ''
}

function getInitials(name) {
  return String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

export default function Header({
  route,
  cartCount,
  wishlistCount,
  unreadCount = 0,
  onOpen,
  onLogoClick,
  menuOpen,
  notificationsOpen = false,
  onLogout,
}) {
  const { user } = useAuth()
  const { getBySlug } = useCatalog()
  const { t } = useI18n()
  const [scrolled, setScrolled] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const menuRef = useRef(null)
  const chipRef = useRef(null)

  const role = user?.role ?? 'guest'
  const isUser = role === 'user'
  const isAdmin = role === 'admin'
  const activeKey = resolveActiveKey(route.path, route.params, getBySlug)
  const firstName = user ? user.name.split(/\s+/)[0] : ''
  const initials = user ? getInitials(user.name) : ''

  const isAuthPage = AUTH_PATHS.includes(route.path)
  const query = route.params.toString()
  const nextParam =
    !isAuthPage && route.path !== '/' ? `?next=${encodeURIComponent(`${route.path}${query ? `?${query}` : ''}`)}` : ''
  const loginHref = `#/masuk${nextParam}`
  const registerHref = `#/daftar${nextParam}`

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Tutup menu akun setiap kali halaman berubah.
  useEffect(() => {
    setAccountOpen(false)
  }, [route.path, query])

  useEscape(() => {
    setAccountOpen(false)
    chipRef.current?.focus()
  }, accountOpen)

  useEffect(() => {
    if (!accountOpen) return undefined
    const onPointerDown = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setAccountOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [accountOpen])

  const closeAccount = () => setAccountOpen(false)

  return (
    <>
      <div className="announce">
        <div className="container announce__inner">
          <span className="announce__note">
            <Sparkles size={13} strokeWidth={1.8} aria-hidden="true" />
            {t('Gratis pengiriman untuk pesanan di atas Rp1.500.000')}
          </span>
          <a className="announce__link" href="#/shop?sort=newest">
            {t('Koleksi terbaru')}
            <ArrowUpRight size={14} strokeWidth={2} aria-hidden="true" />
          </a>
        </div>
      </div>

      <header className={`site-header${scrolled ? ' is-scrolled' : ''}`}>
        <div className="container site-header__inner">
          <button
            type="button"
            className="icon-btn site-header__menu"
            onClick={() => onOpen('menu')}
            aria-label={t('Buka menu navigasi')}
            aria-expanded={Boolean(menuOpen)}
          >
            <Menu size={22} strokeWidth={1.6} aria-hidden="true" />
          </button>

          <Logo onClick={onLogoClick} />

          <nav className="desktop-nav" aria-label={t('Navigasi utama')}>
            {NAV_LINKS.map((link) => {
              const active = activeKey === link.key
              return (
                <a
                  key={link.key}
                  href={`#${link.href}`}
                  className={`desktop-nav__link${active ? ' is-active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  {t(link.label)}
                </a>
              )
            })}
          </nav>

          <div className="header-actions">
            <LanguageToggle className="header-actions__lang" />
            <button
              type="button"
              className="icon-btn header-actions__search"
              onClick={() => onOpen('search')}
              aria-label={t('Cari produk')}
            >
              <Search size={21} strokeWidth={1.6} aria-hidden="true" />
            </button>

            {user ? (
              <button
                type="button"
                className={`icon-btn header-actions__bell${unreadCount > 0 ? ' has-unread' : ''}`}
                onClick={() => onOpen('notifications')}
                aria-label={
                  unreadCount > 0
                    ? t('Buka notifikasi, {count} belum dibaca', { count: unreadCount })
                    : t('Buka notifikasi')
                }
                aria-haspopup="dialog"
                aria-expanded={notificationsOpen}
              >
                <Bell size={21} strokeWidth={1.6} aria-hidden="true" />
                {unreadCount > 0 ? (
                  <span className="count-badge count-badge--alert" aria-hidden="true">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                ) : null}
              </button>
            ) : null}

            {isUser ? (
              <>
                <button
                  type="button"
                  className="icon-btn header-actions__wishlist"
                  onClick={() => onOpen('wishlist')}
                  aria-label={t('Buka wishlist, {count} item', { count: wishlistCount })}
                >
                  <Heart size={21} strokeWidth={1.6} aria-hidden="true" />
                  {wishlistCount > 0 ? (
                    <span className="count-badge" aria-hidden="true">
                      {wishlistCount}
                    </span>
                  ) : null}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onOpen('cart')}
                  aria-label={t('Buka tas belanja, {count} item', { count: cartCount })}
                >
                  <ShoppingBag size={21} strokeWidth={1.6} aria-hidden="true" />
                  {cartCount > 0 ? (
                    <span className="count-badge" aria-hidden="true">
                      {cartCount}
                    </span>
                  ) : null}
                </button>
              </>
            ) : null}

            {isAdmin ? (
              <a
                href="#/admin"
                className={`header-admin-link${route.path === '/admin' ? ' is-active' : ''}`}
                aria-current={route.path === '/admin' ? 'page' : undefined}
                aria-label={t('Dasbor Admin — kelola katalog produk dan pesanan')}
              >
                <LayoutDashboard size={17} strokeWidth={1.8} aria-hidden="true" />
                <span className="header-admin-link__label">{t('Dasbor Admin')}</span>
              </a>
            ) : null}

            {user ? (
              <div className="account-menu" ref={menuRef}>
                <button
                  ref={chipRef}
                  type="button"
                  className={`account-chip${accountOpen ? ' is-open' : ''}${route.path === '/akun' ? ' is-current' : ''}`}
                  onClick={() => setAccountOpen((open) => !open)}
                  aria-expanded={accountOpen}
                  aria-controls="account-pop"
                  aria-label={t('Menu akun {name}, peran {role}', { name: user.name, role: isAdmin ? 'Admin' : 'User' })}
                >
                  <span className="account-chip__avatar" aria-hidden="true">
                    {initials}
                  </span>
                  <span className="account-chip__text" aria-hidden="true">
                    <span className="account-chip__name">{firstName}</span>
                    <span className="account-chip__role">{isAdmin ? 'Admin' : 'User'}</span>
                  </span>
                  <ChevronDown size={15} strokeWidth={2} aria-hidden="true" className="account-chip__caret" />
                </button>

                {accountOpen ? (
                  <div className="account-pop" id="account-pop" aria-label={t('Menu akun')}>
                    <div className="account-pop__head">
                      <span className="account-pop__avatar" aria-hidden="true">
                        {initials}
                      </span>
                      <span className="account-pop__id">
                        <strong>{user.name}</strong>
                        <span>{user.email}</span>
                      </span>
                    </div>
                    <span className={`role-tag role-tag--${isAdmin ? 'admin' : 'user'}`}>
                      {isAdmin ? t('Admin · Pengelola katalog') : t('User · Pembeli')}
                    </span>

                    <div className="account-pop__links">
                      {isAdmin ? (
                        <a href="#/admin" className="account-pop__link" onClick={closeAccount}>
                          <LayoutDashboard size={16} strokeWidth={1.7} aria-hidden="true" />
                          {t('Dasbor Admin')}
                        </a>
                      ) : (
                        <a href="#/akun" className="account-pop__link" onClick={closeAccount}>
                          <UserRound size={16} strokeWidth={1.7} aria-hidden="true" />
                          {t('Akun & Pesanan')}
                        </a>
                      )}
                      {isUser ? (
                        <>
                          <button
                            type="button"
                            className="account-pop__link"
                            onClick={() => {
                              closeAccount()
                              onOpen('wishlist')
                            }}
                          >
                            <Heart size={16} strokeWidth={1.7} aria-hidden="true" />
                            {t('Wishlist')}
                            <span className="account-pop__count">{wishlistCount}</span>
                          </button>
                          <button
                            type="button"
                            className="account-pop__link"
                            onClick={() => {
                              closeAccount()
                              onOpen('cart')
                            }}
                          >
                            <ShoppingBag size={16} strokeWidth={1.7} aria-hidden="true" />
                            {t('Tas Belanja')}
                            <span className="account-pop__count">{cartCount}</span>
                          </button>
                        </>
                      ) : (
                        <a href="#/shop" className="account-pop__link" onClick={closeAccount}>
                          <Package size={16} strokeWidth={1.7} aria-hidden="true" />
                          {t('Lihat Toko')}
                        </a>
                      )}
                      <button
                        type="button"
                        className="account-pop__link"
                        onClick={() => {
                          closeAccount()
                          onOpen('notifications')
                        }}
                      >
                        <Bell size={16} strokeWidth={1.7} aria-hidden="true" />
                        {t('Notifikasi')}
                        <span
                          className={`account-pop__count${unreadCount > 0 ? ' account-pop__count--alert' : ''}`}
                        >
                          {unreadCount > 0 ? unreadCount : 0}
                        </span>
                      </button>
                    </div>

                    <button
                      type="button"
                      className="account-pop__logout"
                      onClick={() => {
                        closeAccount()
                        onLogout()
                      }}
                    >
                      <LogOut size={16} strokeWidth={1.8} aria-hidden="true" />
                      {t('Keluar')}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="header-auth">
                <a href={loginHref} className="header-auth__login">
                  <LogIn size={16} strokeWidth={1.8} aria-hidden="true" />
                  {t('Masuk')}
                </a>
                <a href={registerHref} className="btn btn--primary btn--sm header-auth__register">
                  {t('Daftar')}
                </a>
              </div>
            )}

          </div>
        </div>
      </header>
    </>
  )
}
