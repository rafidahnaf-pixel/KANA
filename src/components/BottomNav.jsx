import { Heart, Home, LayoutDashboard, Search, ShoppingBag, UserRound, Bell } from 'lucide-react'
import { useI18n } from '../context/I18nContext'
import { classNames } from '../lib/utils'

/** Bilah tab bawah ala aplikasi iOS untuk ponsel — menggantikan menu burger. */
export default function BottomNav({
  route,
  role = 'guest',
  cartCount = 0,
  wishlistCount = 0,
  unreadCount = 0,
  onOpen,
}) {
  const { t } = useI18n()
  const path = route?.path || '/'
  const isUser = role === 'user'
  const isAdmin = role === 'admin'

  const items = [
    { key: 'home', label: t('Beranda'), icon: Home, href: '#/', active: path === '/' },
    {
      key: 'shop',
      label: t('Belanja'),
      icon: ShoppingBag,
      href: '#/shop',
      active: path === '/shop' || path.startsWith('/product/'),
    },
    {
      key: 'search',
      label: t('Cari'),
      icon: Search,
      button: true,
      onClick: () => onOpen('search'),
      active: false,
    },
  ]

  if (isUser) {
    items.push({
      key: 'wishlist',
      label: t('Wishlist'),
      icon: Heart,
      button: true,
      onClick: () => onOpen('wishlist'),
      badge: wishlistCount,
      active: false,
    })
    items.push({
      key: 'cart',
      label: t('Tas'),
      icon: ShoppingBag,
      button: true,
      onClick: () => onOpen('cart'),
      badge: cartCount,
      active: false,
    })
  } else if (isAdmin) {
    items.push({
      key: 'admin',
      label: t('Dasbor Admin'),
      icon: LayoutDashboard,
      href: '#/admin',
      active: path === '/admin',
    })
  }

  items.push(
    isAdmin
      ? {
          key: 'notifications',
          label: t('Notifikasi'),
          icon: Bell,
          button: true,
          onClick: () => onOpen('notifications'),
          badge: unreadCount,
          active: false,
        }
      : {
          key: 'account',
          label: isUser ? t('Akun') : t('Masuk'),
          icon: UserRound,
          href: isUser ? '#/akun' : '#/masuk',
          active: path === '/akun' || path === '/masuk' || path === '/daftar',
        },
  )

  // Batasi 5 tab paling relevan agar tidak penuh di layar 320 px.
  const visible = isUser
    ? items.filter((item) => ['home', 'shop', 'search', 'cart', 'account'].includes(item.key))
    : isAdmin
      ? items.filter((item) => ['home', 'shop', 'search', 'admin', 'notifications'].includes(item.key))
      : items.filter((item) => ['home', 'shop', 'search', 'account'].includes(item.key))

  return (
    <nav className="bottom-nav" aria-label={t('Navigasi utama')}>
      {visible.map((item) => {
        const Icon = item.icon
        const content = (
          <>
            <span className="bottom-nav__icon-wrap">
              <Icon size={21} strokeWidth={item.active ? 2 : 1.7} aria-hidden="true" />
              {item.badge > 0 ? (
                <span className="bottom-nav__badge" aria-hidden="true">
                  {item.badge > 9 ? '9+' : item.badge}
                </span>
              ) : null}
            </span>
            <span className="bottom-nav__label">{item.label}</span>
          </>
        )
        if (item.button) {
          return (
            <button
              key={item.key}
              type="button"
              className={classNames('bottom-nav__item', item.active && 'is-active')}
              onClick={item.onClick}
              aria-label={item.badge > 0 ? `${item.label} (${item.badge})` : item.label}
            >
              {content}
            </button>
          )
        }
        return (
          <a
            key={item.key}
            href={item.href}
            className={classNames('bottom-nav__item', item.active && 'is-active')}
            aria-current={item.active ? 'page' : undefined}
          >
            {content}
          </a>
        )
      })}
    </nav>
  )
}
