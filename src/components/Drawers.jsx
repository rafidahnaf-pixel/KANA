import {
  ArrowRight,
  ArrowUpRight,
  Heart,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Minus,
  PackageX,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  UserPlus,
  UserRound,
  X,
} from 'lucide-react'
import Logo from './Logo'
import { buildShopUrl, useEscape, useFocusTrap } from '../hooks'
import { formatIDR } from '../lib/utils'
import { CATEGORIES, FREE_SHIPPING_THRESHOLD, getCategoryLabel, MAX_QTY_PER_ITEM } from '../data/products'
import { LOW_STOCK_THRESHOLD } from '../data/catalog'
import { useAuth } from '../context/AuthContext'
import { useCatalog } from '../context/CatalogContext'
import { useI18n } from '../context/I18nContext'

function getInitials(name) {
  return String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

export function CartDrawer({ items, subtotal, onClose, onUpdateQty, onRemove, onCheckout }) {
  useEscape(onClose)
  const trapRef = useFocusTrap(true)
  const { t, isEn } = useI18n()
  const count = items.reduce((sum, item) => sum + item.qty, 0)
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal)
  const progress = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100))

  return (
    <div className="overlay-root overlay-root--drawer">
      <div className="overlay-backdrop" onClick={onClose} aria-hidden="true" />
      <aside
        ref={trapRef}
        className="drawer drawer--right"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        tabIndex={-1}
      >
        <header className="drawer__head">
          <div className="drawer__title-wrap">
            <h2 id="cart-title" className="drawer__title">
              {t('Tas Belanja')}
            </h2>
            <span className="drawer__count">{t('{n} item', { n: count })}</span>
          </div>
          <button
            type="button"
            className="overlay-close"
            onClick={onClose}
            aria-label={t('Tutup tas belanja')}
            data-autofocus
          >
            <X size={21} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </header>

        {items.length === 0 ? (
          <div className="drawer__empty">
            <span className="drawer__empty-icon" aria-hidden="true">
              <ShoppingBag size={30} strokeWidth={1.3} />
            </span>
            <h3>{t('Tas Anda masih kosong')}</h3>
            <p>
              {t('Mulai dari potongan yang paling dicintai, atau jelajahi seluruh koleksi untuk menemukan sesuatu yang cocok.')}
            </p>
            <a href="#/shop" className="btn btn--primary btn--lg" onClick={onClose}>
              {t('Mulai Belanja')}
              <ArrowUpRight size={18} strokeWidth={1.8} aria-hidden="true" />
            </a>
          </div>
        ) : (
          <>
            <div className="cart-shipping">
              <p className="cart-shipping__text">
                {remaining > 0 ? (
                  <>
                    {t('Tambah')} <strong>{formatIDR(remaining)}</strong> {t('lagi untuk gratis pengiriman.')}
                  </>
                ) : (
                  <>
                    <strong>{t('Selamat!')}</strong> {t('Pesanan Anda mendapat gratis pengiriman Reguler.')}
                  </>
                )}
              </p>
              <div
                className="cart-shipping__track"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
                aria-label={t('Progres menuju gratis pengiriman')}
              >
                <span className="cart-shipping__bar" style={{ width: `${progress}%` }} />
              </div>
            </div>

            <div className="drawer__body">
              <ul className="cart-list">
                {items.map((item) => {
                  const { product, color, qty } = item
                  const size = item.size || ''
                  const stock = Math.max(0, product.stock)
                  const limit = Math.min(MAX_QTY_PER_ITEM, Math.max(1, stock))
                  const lowStock = stock <= LOW_STOCK_THRESHOLD
                  const swatch = product.colors.find((option) => option.name === color)
                  return (
                    <li className="cart-item" key={item.key || `${product.id}-${color}-${size}`}>
                      <a
                        href={`#/product/${product.slug}`}
                        className="cart-item__media"
                        onClick={onClose}
                        aria-label={t('Lihat {name}', { name: product.name })}
                      >
                        <img src={product.images[0]} alt={product.name} loading="lazy" />
                      </a>
                      <div className="cart-item__info">
                        <span className="cart-item__category">{getCategoryLabel(product.category, isEn)}</span>
                        <a href={`#/product/${product.slug}`} className="cart-item__name" onClick={onClose}>
                          {product.name}
                        </a>
                        <span className="cart-item__variant">
                          {swatch ? (
                            <span
                              className="cart-item__swatch"
                              style={{ backgroundColor: swatch.hex }}
                              aria-hidden="true"
                            />
                          ) : null}
                          {color}
                          {size ? (
                            <span className="cart-item__size">
                              {' '}
                              · {t('Ukuran')} {size}
                            </span>
                          ) : null}
                        </span>

                        <div className="cart-item__row">
                          <div
                            className="qty-stepper qty-stepper--sm"
                            role="group"
                            aria-label={t('Jumlah untuk {name}', { name: product.name })}
                          >
                            <button
                              type="button"
                              onClick={() => onUpdateQty(product.id, color, size, qty - 1)}
                              disabled={qty <= 1}
                              aria-label={t('Kurangi jumlah {name}', { name: product.name })}
                            >
                              <Minus size={13} strokeWidth={2} aria-hidden="true" />
                            </button>
                            <span aria-live="polite">{qty}</span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(product.id, color, size, qty + 1)}
                              disabled={qty >= limit}
                              aria-label={t('Tambah jumlah {name}', { name: product.name })}
                            >
                              <Plus size={13} strokeWidth={2} aria-hidden="true" />
                            </button>
                          </div>
                          <span className="cart-item__price">{formatIDR(product.price * qty)}</span>
                        </div>

                        {lowStock ? (
                          <span className="cart-item__stock">
                            {stock <= 0 ? t('Stok habis') : t('Tersisa {n} unit — batas jumlah di tas', { n: stock })}
                          </span>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        className="cart-item__remove"
                        onClick={() => onRemove(product.id, color, size)}
                        aria-label={t('Hapus {name} dari tas', { name: product.name })}
                      >
                        <Trash2 size={16} strokeWidth={1.6} aria-hidden="true" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>

            <footer className="drawer__foot">
              <div className="cart-total-row">
                <span>{t('Subtotal')}</span>
                <strong>{formatIDR(subtotal)}</strong>
              </div>
              <p className="cart-total-note">
                {t('Harga sudah termasuk PPN. Ongkos kirim dihitung pada langkah checkout.')}
              </p>
              <button type="button" className="btn btn--primary btn--lg drawer__cta" onClick={onCheckout}>
                <Lock size={16} strokeWidth={1.8} aria-hidden="true" />
                {t('Lanjut ke Checkout')}
                <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </button>
              <button type="button" className="drawer__continue" onClick={onClose}>
                {t('Lanjut belanja')}
              </button>
            </footer>
          </>
        )}
      </aside>
    </div>
  )
}

export function WishlistDrawer({ items, onClose, onRemove, onAddToCart }) {
  useEscape(onClose)
  const trapRef = useFocusTrap(true)
  const { t, isEn } = useI18n()

  return (
    <div className="overlay-root overlay-root--drawer">
      <div className="overlay-backdrop" onClick={onClose} aria-hidden="true" />
      <aside
        ref={trapRef}
        className="drawer drawer--right"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wishlist-title"
        tabIndex={-1}
      >
        <header className="drawer__head">
          <div className="drawer__title-wrap">
            <h2 id="wishlist-title" className="drawer__title">
              {t('Wishlist')}
            </h2>
            <span className="drawer__count">{t('{n} item', { n: items.length })}</span>
          </div>
          <button
            type="button"
            className="overlay-close"
            onClick={onClose}
            aria-label={t('Tutup wishlist')}
            data-autofocus
          >
            <X size={21} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </header>

        {items.length === 0 ? (
          <div className="drawer__empty">
            <span className="drawer__empty-icon" aria-hidden="true">
              <Heart size={30} strokeWidth={1.3} />
            </span>
            <h3>{t('Belum ada yang disimpan')}</h3>
            <p>
              {t('Tekan ikon hati pada produk favorit Anda, dan temukan kembali di sini kapan pun Anda siap.')}
            </p>
            <a href="#/shop" className="btn btn--primary btn--lg" onClick={onClose}>
              {t('Jelajahi Koleksi')}
              <ArrowUpRight size={18} strokeWidth={1.8} aria-hidden="true" />
            </a>
          </div>
        ) : (
          <div className="drawer__body drawer__body--wishlist">
            <ul className="cart-list">
              {items.map((product) => {
                const soldOut = Math.max(0, product.stock) <= 0
                return (
                  <li className="cart-item" key={product.id}>
                    <a
                      href={`#/product/${product.slug}`}
                      className="cart-item__media"
                      onClick={onClose}
                      aria-label={t('Lihat {name}', { name: product.name })}
                    >
                      <img src={product.images[0]} alt={product.name} loading="lazy" />
                    </a>
                    <div className="cart-item__info">
                      <span className="cart-item__category">{getCategoryLabel(product.category, isEn)}</span>
                      <a href={`#/product/${product.slug}`} className="cart-item__name" onClick={onClose}>
                        {product.name}
                      </a>
                      <span className="cart-item__price cart-item__price--static">{formatIDR(product.price)}</span>
                      <button
                        type="button"
                        className="btn btn--outline btn--sm wishlist-add"
                        onClick={() => onAddToCart(product)}
                        disabled={soldOut}
                      >
                        {soldOut ? (
                          <PackageX size={15} strokeWidth={1.7} aria-hidden="true" />
                        ) : (
                          <ShoppingBag size={15} strokeWidth={1.7} aria-hidden="true" />
                        )}
                        {soldOut ? t('Stok habis') : t('Tambah ke Tas')}
                      </button>
                    </div>
                    <button
                      type="button"
                      className="cart-item__remove"
                      onClick={() => onRemove(product.id)}
                      aria-label={t('Hapus {name} dari wishlist', { name: product.name })}
                    >
                      <X size={17} strokeWidth={1.8} aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </aside>
    </div>
  )
}

function MenuAccount({ onClose, onLogout }) {
  const { user } = useAuth()
  const { t } = useI18n()
  const role = user?.role ?? 'guest'

  if (!user) {
    return (
      <div className="menu-account menu-account--guest">
        <span className="eyebrow eyebrow--light">{t('Akun')}</span>
        <p className="menu-account__guest-text">
          {t('Masuk sebagai user untuk berbelanja, atau sebagai admin untuk mengelola katalog dan memproses pesanan. Tamu hanya dapat melihat koleksi.')}
        </p>
        <div className="menu-account__guest-actions">
          <a href="#/masuk" className="btn btn--light" onClick={onClose}>
            <LogIn size={16} strokeWidth={1.8} aria-hidden="true" />
            {t('Masuk')}
          </a>
          <a href="#/daftar" className="btn btn--outline-light" onClick={onClose}>
            <UserPlus size={16} strokeWidth={1.8} aria-hidden="true" />
            {t('Daftar')}
          </a>
        </div>
      </div>
    )
  }

  const isAdmin = role === 'admin'
  return (
    <div className="menu-account">
      <span className="eyebrow eyebrow--light">{isAdmin ? t('Akun Admin') : t('Akun User')}</span>
      <div className="menu-account__id">
        <span className="menu-account__avatar" aria-hidden="true">
          {getInitials(user.name)}
        </span>
        <span className="menu-account__meta">
          <strong>{user.name}</strong>
          <span>{user.email}</span>
        </span>
      </div>
      <div className="menu-account__links">
        {isAdmin ? (
          <>
            <a href="#/admin" className="menu-account__link" onClick={onClose}>
              <LayoutDashboard size={16} strokeWidth={1.8} aria-hidden="true" />
              {t('Dasbor Admin')}
            </a>
            <a href="#/akun" className="menu-account__link" onClick={onClose}>
              <UserRound size={16} strokeWidth={1.8} aria-hidden="true" />
              {t('Akun Saya')}
            </a>
          </>
        ) : (
          <a href="#/akun" className="menu-account__link" onClick={onClose}>
            <UserRound size={16} strokeWidth={1.8} aria-hidden="true" />
            {t('Akun & Riwayat Pesanan')}
          </a>
        )}
        <button
          type="button"
          className="menu-account__link menu-account__link--logout"
          onClick={() => {
            onClose()
            onLogout()
          }}
        >
          <LogOut size={16} strokeWidth={1.8} aria-hidden="true" />
          {t('Keluar')}
        </button>
      </div>
    </div>
  )
}

export function MobileMenu({ onClose, onOpenInfo, onLogout, onSearch }) {
  useEscape(onClose)
  const trapRef = useFocusTrap(true)
  const { getCount } = useCatalog()
  const { t, isEn } = useI18n()

  const menuLinks = [
    { index: '01', label: t('Baru'), sub: t('Koleksi terbaru'), href: buildShopUrl({ sort: 'newest' }) },
    ...CATEGORIES.map((category, index) => ({
      index: String(index + 2).padStart(2, '0'),
      label: isEn && category.labelEn ? category.labelEn : category.label,
      sub: t('{n} produk', { n: getCount(category.id) }),
      href: buildShopUrl({ category: category.id }),
    })),
    {
      index: String(CATEGORIES.length + 2).padStart(2, '0'),
      label: t('Jurnal'),
      sub: t('Catatan dari studio'),
      href: '/journal',
    },
  ]

  return (
    <div className="overlay-root overlay-root--drawer">
      <div className="overlay-backdrop" onClick={onClose} aria-hidden="true" />
      <aside
        ref={trapRef}
        className="drawer drawer--left drawer--menu"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-menu-title"
        tabIndex={-1}
      >
        <header className="menu__head">
          <span id="mobile-menu-title" className="sr-only">
            {t('Menu navigasi')}
          </span>
          <Logo light onClick={onClose} />
          <button
            type="button"
            className="overlay-close overlay-close--light"
            onClick={onClose}
            aria-label={t('Tutup menu')}
            data-autofocus
          >
            <X size={22} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </header>

        <div className="menu__scroll">
          {onSearch ? (
            <button
              type="button"
              className="menu-search"
              onClick={() => {
                onClose()
                onSearch()
              }}
            >
              <Search size={17} strokeWidth={1.8} aria-hidden="true" />
              <span className="menu-search__text">{t('Cari produk di KANA…')}</span>
              <span className="menu-search__hint" aria-hidden="true">
                {t('Telusuri')}
              </span>
            </button>
          ) : null}

          <nav className="menu__nav" aria-label={t('Navigasi seluler')}>
            <ul>
              {menuLinks.map((link) => (
                <li key={link.label}>
                  <a href={`#${link.href}`} className="menu__link" onClick={onClose}>
                    <span className="menu__index">{link.index}</span>
                    <span className="menu__link-text">
                      <span className="menu__label">{link.label}</span>
                      <span className="menu__sub">{link.sub}</span>
                    </span>
                    <ArrowUpRight size={20} strokeWidth={1.5} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <MenuAccount onClose={onClose} onLogout={onLogout} />
        </div>

        <div className="menu__foot">
          <div className="menu__secondary">
            <button type="button" onClick={() => onOpenInfo('about')}>
              {t('Tentang KANA')}
            </button>
            <button type="button" onClick={() => onOpenInfo('faq')}>
              {t('FAQ')}
            </button>
            <button type="button" onClick={() => onOpenInfo('shipping')}>
              {t('Pengiriman & Retur')}
            </button>
            <button type="button" onClick={() => onOpenInfo('contact')}>
              {t('Hubungi Kami')}
            </button>
          </div>
          <p className="menu__note">
            {t('Gratis pengiriman untuk pesanan di atas Rp1.500.000 · Retur 30 hari · Garansi resmi KANA.')}
          </p>
        </div>
      </aside>
    </div>
  )
}
