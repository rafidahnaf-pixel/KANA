import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import ProductPurchase from './ProductPurchase'
import ProductCard from './ProductCard'
import ProductReviews from './ProductReviews'
import Reveal from './Reveal'
import { getCategoryLabel } from '../data/products'
import { useCatalog } from '../context/CatalogContext'
import { useAuth } from '../context/AuthContext'
import { useI18n } from '../context/I18nContext'
import { pushRecent } from '../lib/recent'
import { classNames } from '../lib/utils'

export default function Product({
  slug,
  wishlist,
  onToggleWishlist,
  onAddToCart,
  onQuickView,
  onQuickAdd,
  onWatchToggle,
  watches,
  sizes,
}) {
  const { getBySlug, getById, getRelated, visibleProducts, refresh } = useCatalog()
  const { user } = useAuth()
  const { t, isEn } = useI18n()
  const product = getBySlug(slug)
  const [activeImage, setActiveImage] = useState(0)
  const [recentIds, setRecentIds] = useState([])
  const recentScope = user?.id || 'guest'
  const productId = product?.id || ''

  useEffect(() => {
    setActiveImage(0)
  }, [slug])

  // Catat produk yang baru saja dilihat untuk tampilan "Baru Dilihat" (localStorage per pengguna/tamu).
  useEffect(() => {
    if (!productId) {
      setRecentIds([])
      return
    }
    setRecentIds(pushRecent(recentScope, productId))
  }, [recentScope, productId])

  if (!product) {
    return (
      <div className="container not-found">
        <span className="eyebrow">{t('404 — Tidak Ditemukan')}</span>
        <h1 className="not-found__title">
          {t('Produk ini sudah')} <em>{t('tidak tersedia.')}</em>
        </h1>
        <p>
          {t('Mungkin koleksinya telah berganti atau tautan yang Anda buka tidak lengkap. Jelajahi koleksi kami yang lain — kami yakin Anda akan menemukan sesuatu yang cocok.')}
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

  const related = getRelated(product, 4)
  const recentProducts = recentIds
    .filter((id) => id !== product.id)
    .map((id) => getById(id))
    .filter((item) => item && item.status === 'active' && item.id !== product.id)
    .slice(0, 4)
  // "Mungkin kamu juga suka": rekomendasi lintas kategori yang saling melengkapi,
  // diurutkan dari rating kolektif lalu kedekatan harga dengan produk yang sedang dilihat.
  const crossSell = visibleProducts
    .filter((item) => item.id !== product.id && item.category !== product.category && item.stock > 0)
    .map((item) => ({ item, score: (Number(item.rating) || 0) * Math.log10((Number(item.reviews) || 0) + 10) }))
    .sort((a, b) => b.score - a.score || Math.abs(a.item.price - product.price) - Math.abs(b.item.price - product.price))
    .slice(0, 4)
    .map((entry) => entry.item)
  const categoryLabel = getCategoryLabel(product.category, isEn)
  const images = product.images
  const currentImage = images[Math.min(activeImage, images.length - 1)] || images[0]

  return (
    <div className="pdp">
      <div className="container">
        <nav className="breadcrumb pdp__breadcrumb" aria-label="Breadcrumb">
          <a href="#/">{t('Beranda')}</a>
          <span aria-hidden="true">/</span>
          <a href={`#/shop?category=${product.category}`}>{categoryLabel}</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{product.name}</span>
        </nav>

        <div className="pdp__grid">
          <div className="pdp__gallery">
            <div className="pdp__main-media">
              <img
                key={currentImage}
                src={currentImage}
                alt={`${product.name} — ${t('tampilan')} ${activeImage + 1}`}
                fetchPriority="high"
                decoding="async"
              />
              <div className="pdp__badges">
                {product.badge ? (
                  <span
                    className={classNames(
                      'badge',
                      product.badge === 'New' && 'badge--clay',
                      product.badge === 'Limited' && 'badge--outline',
                      product.badge === 'Bestseller' && 'badge--ink',
                    )}
                  >
                    {product.badge}
                  </span>
                ) : null}
              </div>
              <a href="#/shop" className="pdp__back">
                <ArrowLeft size={15} strokeWidth={1.8} aria-hidden="true" />
                {t('Semua produk')}
              </a>
            </div>

            {images.length > 1 ? (
              <div className="pdp__thumbs" role="group" aria-label={t('Pilih foto produk')}>
                {images.map((image, index) => (
                  <button
                    key={image}
                    type="button"
                    className={classNames('pdp__thumb', index === activeImage && 'is-active')}
                    onClick={() => setActiveImage(index)}
                    aria-label={`${t('Tampilkan foto')} ${index + 1} ${t('dari')} ${images.length}`}
                    aria-pressed={index === activeImage}
                  >
                    <img src={image} alt="" aria-hidden="true" loading="lazy" decoding="async" />
                  </button>
                ))}
              </div>
            ) : (
              <p className="pdp__gallery-note">
                <span aria-hidden="true">✦</span>{' '}
                {t('Setiap potong difoto apa adanya. Variasi tekstur alami adalah bagian dari karakter bahan.')}
              </p>
            )}
          </div>

          <div className="pdp__info">
            <ProductPurchase
              product={product}
              variant="page"
              wished={wishlist.includes(product.id)}
              onToggleWishlist={onToggleWishlist}
              onAdd={onAddToCart}
              onWatchToggle={onWatchToggle}
              watches={watches}
              sizes={sizes}
            />
          </div>
        </div>
      </div>

      <ProductReviews product={product} onCatalogRefresh={() => refresh().catch(() => {})} />

      {crossSell.length > 0 ? (
        <section className="section pdp__crosssell" aria-labelledby="crosssell-title">
          <div className="container">
            <div className="section-head">
              <Reveal className="section-head__main">
                <span className="eyebrow">{t('Rekomendasi untuk Anda')}</span>
                <h2 id="crosssell-title" className="section-title">
                  {t('Mungkin kamu juga')} <em>{t('suka.')}</em>
                </h2>
              </Reveal>
              <Reveal className="section-head__aside" delay={100}>
                <a href="#/shop" className="link-arrow">
                  {t('Jelajahi semua koleksi')}
                </a>
              </Reveal>
            </div>
            <div className="products-grid products-grid--related">
              {crossSell.map((item, index) => (
                <Reveal key={item.id} delay={(index % 4) * 70}>
                  <ProductCard
                    product={item}
                    wished={wishlist.includes(item.id)}
                    onToggleWishlist={onToggleWishlist}
                    onQuickView={onQuickView}
                    onQuickAdd={onQuickAdd}
                  />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="section pdp__related" aria-labelledby="related-title">
        <div className="container">
          <div className="section-head">
            <Reveal className="section-head__main">
              <span className="eyebrow">{t('Lengkapi Gaya Anda')}</span>
              <h2 id="related-title" className="section-title">
                {t('Padukan dengan')} <em>{t('baik.')}</em>
              </h2>
            </Reveal>
            <Reveal className="section-head__aside" delay={100}>
              <a href={`#/shop?category=${product.category}`} className="link-arrow">
                {t('Lihat semua')} {categoryLabel.toLowerCase()}
              </a>
            </Reveal>
          </div>

          <div className="products-grid products-grid--related">
            {related.map((item, index) => (
              <Reveal key={item.id} delay={(index % 4) * 70}>
                <ProductCard
                  product={item}
                  wished={wishlist.includes(item.id)}
                  onToggleWishlist={onToggleWishlist}
                  onQuickView={onQuickView}
                  onQuickAdd={onQuickAdd}
                />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {recentProducts.length > 0 ? (
        <section className="section recent-section" aria-labelledby="recent-title">
          <div className="container">
            <div className="section-head">
              <Reveal className="section-head__main">
                <span className="eyebrow">{t('Baru Dilihat')}</span>
                <h2 id="recent-title" className="section-title">
                  {t('Kembali ke yang')} <em>{t('sempat Anda lihat.')}</em>
                </h2>
              </Reveal>
              <Reveal className="section-head__aside" delay={100}>
                <a href="#/shop" className="link-arrow">
                  {t('Jelajahi semua koleksi')}
                </a>
              </Reveal>
            </div>
            <div className="products-grid products-grid--related">
              {recentProducts.map((item, index) => (
                <Reveal key={item.id} delay={(index % 4) * 70}>
                  <ProductCard
                    product={item}
                    wished={wishlist.includes(item.id)}
                    onToggleWishlist={onToggleWishlist}
                    onQuickView={onQuickView}
                    onQuickAdd={onQuickAdd}
                  />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  )
}
