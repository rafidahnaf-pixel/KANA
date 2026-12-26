import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import ProductPurchase from './ProductPurchase'
import ProductCard from './ProductCard'
import Reveal from './Reveal'
import { getCategoryLabel } from '../data/products'
import { useCatalog } from '../context/CatalogContext'
import { classNames } from '../lib/utils'

export default function Product({
  slug,
  wishlist,
  onToggleWishlist,
  onAddToCart,
  onQuickView,
  onQuickAdd,
}) {
  const { getBySlug, getRelated } = useCatalog()
  const product = getBySlug(slug)
  const [activeImage, setActiveImage] = useState(0)

  useEffect(() => {
    setActiveImage(0)
  }, [slug])

  if (!product) {
    return (
      <div className="container not-found">
        <span className="eyebrow">404 — Tidak Ditemukan</span>
        <h1 className="not-found__title">
          Produk ini sudah <em>tidak tersedia.</em>
        </h1>
        <p>
          Mungkin koleksinya telah berganti atau tautan yang Anda buka tidak lengkap. Jelajahi koleksi
          kami yang lain — kami yakin Anda akan menemukan sesuatu yang cocok.
        </p>
        <div className="not-found__actions">
          <a href="#/shop" className="btn btn--primary btn--lg">
            Jelajahi Koleksi
          </a>
          <a href="#/" className="btn btn--outline btn--lg">
            Kembali ke Beranda
          </a>
        </div>
      </div>
    )
  }

  const related = getRelated(product, 4)
  const categoryLabel = getCategoryLabel(product.category)
  const images = product.images
  const currentImage = images[Math.min(activeImage, images.length - 1)] || images[0]

  return (
    <div className="pdp">
      <div className="container">
        <nav className="breadcrumb pdp__breadcrumb" aria-label="Breadcrumb">
          <a href="#/">Beranda</a>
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
                alt={`${product.name} — tampilan ${activeImage + 1}`}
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
                Semua produk
              </a>
            </div>

            {images.length > 1 ? (
              <div className="pdp__thumbs" role="group" aria-label="Pilih foto produk">
                {images.map((image, index) => (
                  <button
                    key={image}
                    type="button"
                    className={classNames('pdp__thumb', index === activeImage && 'is-active')}
                    onClick={() => setActiveImage(index)}
                    aria-label={`Tampilkan foto ${index + 1} dari ${images.length}`}
                    aria-pressed={index === activeImage}
                  >
                    <img src={image} alt="" aria-hidden="true" loading="lazy" decoding="async" />
                  </button>
                ))}
              </div>
            ) : (
              <p className="pdp__gallery-note">
                <span aria-hidden="true">✦</span> Setiap potong difoto apa adanya. Variasi tekstur alami
                adalah bagian dari karakter bahan.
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
            />
          </div>
        </div>
      </div>

      <section className="section pdp__related" aria-labelledby="related-title">
        <div className="container">
          <div className="section-head">
            <Reveal className="section-head__main">
              <span className="eyebrow">Lengkapi Gaya Anda</span>
              <h2 id="related-title" className="section-title">
                Dipadukan dengan <em>baik.</em>
              </h2>
            </Reveal>
            <Reveal className="section-head__aside" delay={100}>
              <a href={`#/shop?category=${product.category}`} className="link-arrow">
                Lihat semua {categoryLabel.toLowerCase()}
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
    </div>
  )
}
