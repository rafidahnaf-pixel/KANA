import { useMemo, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Search, X } from 'lucide-react'
import { getCategory, getCategoryLabel } from '../data/products'
import { useCatalog } from '../context/CatalogContext'
import { formatIDR } from '../lib/utils'
import { useI18n } from '../context/I18nContext'
import { navigate, useEscape, useFocusTrap } from '../hooks'

const POPULAR_QUERIES = ['Jam tangan', 'Tas', 'Kacamata', 'Perhiasan', 'Kulit']

function searchProducts(query, source) {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return []
  return source.filter((product) => {
    const haystack = [
      product.name,
      getCategory(product.category)?.label ?? '',
      getCategory(product.category)?.labelEn ?? '',
      product.tagline,
      product.description,
      product.badge ?? '',
      ...product.colors.map((color) => color.name),
    ]
      .join(' ')
      .toLowerCase()
    return tokens.every((token) => haystack.includes(token))
  }).sort((a, b) => (a.featured ?? 50) - (b.featured ?? 50) || b.rating - a.rating)
}

export default function SearchOverlay({ onClose }) {
  const { visibleProducts, getFeatured } = useCatalog()
  const { t, isEn } = useI18n()
  const [query, setQuery] = useState('')
  const inputRef = useRef(null)
  const trapRef = useFocusTrap(true)
  useEscape(onClose)

  const trimmed = query.trim()
  const results = useMemo(
    () => searchProducts(trimmed, visibleProducts),
    [trimmed, visibleProducts],
  )
  const suggestions = useMemo(() => {
    const featured = getFeatured().slice(0, 4)
    return featured.length > 0 ? featured : visibleProducts.slice(0, 4)
  }, [getFeatured, visibleProducts])
  const visibleResults = results.slice(0, 6)

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!trimmed) return
    onClose()
    navigate(`/shop?q=${encodeURIComponent(trimmed)}`)
  }

  const applyQuery = (value) => {
    setQuery(value)
    inputRef.current?.focus()
  }

  return (
    <div className="search-root">
      <div className="overlay-backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={trapRef}
        className="search-panel"
        role="dialog"
        aria-modal="true"
        aria-label={t('Cari produk KANA')}
        tabIndex={-1}
      >
        <div className="container">
          <div className="search-panel__top">
            <form className="search-panel__form" onSubmit={handleSubmit} role="search">
              <Search size={24} strokeWidth={1.5} aria-hidden="true" />
              <label htmlFor="site-search" className="sr-only">
                {t('Cari produk')}
              </label>
              <input
                ref={inputRef}
                id="site-search"
                type="search"
                autoComplete="off"
                placeholder={t('Cari jam tangan, tas, kacamata…')}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                data-autofocus
              />
              {query ? (
                <button
                  type="button"
                  className="search-panel__clear"
                  onClick={() => applyQuery('')}
                  aria-label={t('Bersihkan pencarian')}
                >
                  <X size={18} strokeWidth={1.8} aria-hidden="true" />
                </button>
              ) : null}
              <button type="submit" className="btn btn--primary search-panel__submit" disabled={!trimmed}>
                {t('Cari')}
              </button>
            </form>
            <button
              type="button"
              className="overlay-close search-panel__close"
              onClick={onClose}
              aria-label={t('Tutup pencarian')}
            >
              <X size={22} strokeWidth={1.7} aria-hidden="true" />
            </button>
          </div>

          <div className="search-panel__body">
            <div className="search-panel__chips">
              <span className="search-panel__label">{t('Pencarian populer')}</span>
              <div className="search-panel__chips-row">
                {POPULAR_QUERIES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`chip chip--soft${
                      trimmed.toLowerCase() === item.toLowerCase() || trimmed.toLowerCase() === t(item).toLowerCase()
                        ? ' is-active'
                        : ''
                    }`}
                    onClick={() => applyQuery(t(item))}
                  >
                    {t(item)}
                  </button>
                ))}
              </div>
            </div>

            {trimmed ? (
              <div className="search-results" aria-live="polite">
                <div className="search-results__head">
                  <span className="search-panel__label">
                    {results.length > 0
                      ? t('{n} hasil untuk “{q}”', { n: results.length, q: trimmed })
                      : t('Tidak ada hasil untuk “{q}”', { q: trimmed })}
                  </span>
                  {results.length > 0 ? <span className="search-results__hint">{t('Tekan Enter untuk melihat semua')}</span> : null}
                </div>

                {visibleResults.length > 0 ? (
                  <>
                    <ul className="search-results__list">
                      {visibleResults.map((product) => (
                        <li key={product.id}>
                          <a href={`#/product/${product.slug}`} className="search-result" onClick={onClose}>
                            <span className="search-result__thumb">
                              <img src={product.images[0]} alt="" aria-hidden="true" loading="lazy" />
                            </span>
                            <span className="search-result__info">
                              <span className="search-result__category">{getCategoryLabel(product.category, isEn)}</span>
                              <span className="search-result__name">{product.name}</span>
                              <span className="search-result__price">
                                {formatIDR(product.price)}
                                {product.compareAt ? <s>{formatIDR(product.compareAt)}</s> : null}
                              </span>
                            </span>
                            <span className="search-result__arrow" aria-hidden="true">
                              <ArrowUpRight size={18} strokeWidth={1.7} />
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                    <button type="button" className="search-results__all" onClick={handleSubmit}>
                      {t('Lihat semua {n} hasil untuk “{q}”', { n: results.length, q: trimmed })}
                      <ArrowRight size={16} strokeWidth={1.8} aria-hidden="true" />
                    </button>
                  </>
                ) : (
                  <div className="search-empty">
                    <p>
                      {t('Coba kata kunci yang lebih umum seperti')} <strong>{t('jam tangan')}</strong>,{' '}
                      <strong>{t('tas')}</strong>, {t('atau')} <strong>{t('emas')}</strong>.
                    </p>
                    <button type="button" className="btn btn--outline" onClick={() => applyQuery('')}>
                      {t('Lihat Pencarian Populer')}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="search-suggest">
                <span className="search-panel__label">{t('Paling dicari minggu ini')}</span>
                <div className="search-suggest__grid">
                  {suggestions.map((product) => (
                    <a
                      key={product.id}
                      href={`#/product/${product.slug}`}
                      className="search-suggest__card"
                      onClick={onClose}
                    >
                      <span className="search-suggest__thumb">
                        <img src={product.images[0]} alt="" aria-hidden="true" loading="lazy" />
                      </span>
                      <span className="search-suggest__text">
                        <span className="search-suggest__category">{getCategoryLabel(product.category, isEn)}</span>
                        <span className="search-suggest__name">{product.name}</span>
                        <span className="search-suggest__price">{formatIDR(product.price)}</span>
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
