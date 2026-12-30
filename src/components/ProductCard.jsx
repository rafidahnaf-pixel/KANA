import { Heart, Lock, PackageX, Plus } from 'lucide-react'
import { discountPercent, formatIDR } from '../lib/utils'
import { getCategoryLabel } from '../data/products'
import { useAuth } from '../context/AuthContext'
import { useI18n } from '../context/I18nContext'
import Stars from './Stars'

function badgeClass(badge) {
  if (badge === 'New') return 'badge--clay'
  if (badge === 'Limited') return 'badge--outline'
  return 'badge--ink'
}

export default function ProductCard({
  product,
  wished,
  onToggleWishlist,
  onQuickView,
  onQuickAdd,
  eager = false,
}) {
  const { user } = useAuth()
  const { t, isEn } = useI18n()
  const canShop = user?.role === 'user'
  const isAdmin = user?.role === 'admin'
  const discount = discountPercent(product.price, product.compareAt)
  const hoverImage = product.images[1]
  const soldOut = Math.max(0, product.stock) <= 0
  const hasRating = product.rating > 0 || product.reviews > 0
  const wishlisted = canShop && Boolean(wished)

  return (
    <article className="product-card">
      <div className="product-card__media">
        <a
          href={`#/product/${product.slug}`}
          className="product-card__media-link"
          aria-label={t('Lihat {name}', { name: product.name })}
        >
          <img
            src={product.images[0]}
            alt={product.name}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            className="product-card__img"
          />
          {hoverImage ? (
            <img
              src={hoverImage}
              alt=""
              aria-hidden="true"
              loading="lazy"
              decoding="async"
              className="product-card__img product-card__img--hover"
            />
          ) : null}
        </a>

        <div className="product-card__badges">
          {product.badge ? (
            <span className={`badge ${badgeClass(product.badge)}`}>{product.badge}</span>
          ) : null}
          {discount > 0 ? <span className="badge badge--sale">−{discount}%</span> : null}
          {soldOut ? <span className="badge badge--sold">{t('Stok habis')}</span> : null}
        </div>

        <button
          type="button"
          className={`product-card__wish${wishlisted ? ' is-active' : ''}${canShop ? '' : ' is-guest'}`}
          onClick={() => onToggleWishlist(product)}
          aria-label={
            canShop
              ? wishlisted
                ? t('Hapus {name} dari wishlist', { name: product.name })
                : t('Simpan {name} ke wishlist', { name: product.name })
              : isAdmin
                ? t('Wishlist khusus akun user — {name}', { name: product.name })
                : t('Masuk untuk menyimpan {name} ke wishlist', { name: product.name })
          }
          aria-pressed={canShop ? wishlisted : undefined}
        >
          <Heart size={18} strokeWidth={1.7} fill={wishlisted ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>

        <div className="product-card__actions">
          <button
            type="button"
            className="product-card__quick"
            onClick={() => onQuickView(product)}
            aria-label={t('Lihat cepat {name}', { name: product.name })}
          >
            {t('Lihat cepat')}
          </button>
          {canShop ? (
            <button
              type="button"
              className="product-card__add"
              onClick={() => onQuickAdd(product)}
              disabled={soldOut}
              aria-label={
                soldOut
                  ? t('{name} sedang habis', { name: product.name })
                  : t('Tambahkan {name} ke tas', { name: product.name })
              }
              title={soldOut ? t('Stok habis') : t('Tambah cepat ke tas')}
            >
              {soldOut ? (
                <PackageX size={17} strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <Plus size={19} strokeWidth={2} aria-hidden="true" />
              )}
            </button>
          ) : (
            <button
              type="button"
              className="product-card__add product-card__add--gate"
              onClick={() => onQuickAdd(product)}
              aria-label={
                isAdmin
                  ? t('Khusus akun user — kelola {name} di Dasbor Admin', { name: product.name })
                  : t('Masuk untuk menambahkan {name} ke tas', { name: product.name })
              }
              title={isAdmin ? t('Kelola di Dasbor Admin') : t('Masuk untuk berbelanja')}
            >
              <Lock size={15} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="product-card__info">
        <div className="product-card__meta">
          <span className="eyebrow eyebrow--plain">{getCategoryLabel(product.category, isEn)}</span>
          {hasRating ? (
            <span className="product-card__rating">
              <Stars value={product.rating} size={11} />
              <span>{product.rating.toFixed(1)}</span>
              <span className="product-card__reviews">({product.reviews})</span>
            </span>
          ) : null}
        </div>
        <h3 className="product-card__name">
          <a href={`#/product/${product.slug}`}>{product.name}</a>
        </h3>
        <div className="product-card__price">
          <span className="price">{formatIDR(product.price)}</span>
          {product.compareAt ? <s className="price-compare">{formatIDR(product.compareAt)}</s> : null}
        </div>
      </div>
    </article>
  )
}
