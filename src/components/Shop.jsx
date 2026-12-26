import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, Check, ChevronDown, SearchX, SlidersHorizontal, X } from 'lucide-react'
import ProductCard from './ProductCard'
import { CATEGORIES, getCategory } from '../data/products'
import { useCatalog } from '../context/CatalogContext'
import { buildShopUrl, navigate } from '../hooks'
import { classNames } from '../lib/utils'

const SORT_OPTIONS = [
  { value: 'featured', label: 'Unggulan' },
  { value: 'newest', label: 'Terbaru' },
  { value: 'price-asc', label: 'Harga: terendah ke tertinggi' },
  { value: 'price-desc', label: 'Harga: tertinggi ke terendah' },
  { value: 'rating', label: 'Rating tertinggi' },
]

const PRICE_RANGES = [
  { value: 'all', label: 'Semua harga', min: 0, max: Infinity },
  { value: 'under-1500', label: 'Di bawah Rp1.500.000', min: 0, max: 1499999 },
  { value: '1500-2500', label: 'Rp1.500.000 – Rp2.500.000', min: 1500000, max: 2500000 },
  { value: '2500-3500', label: 'Rp2.500.000 – Rp3.500.000', min: 2500001, max: 3500000 },
  { value: 'over-3500', label: 'Di atas Rp3.500.000', min: 3500001, max: Infinity },
]

const SORTERS = {
  featured: (a, b) =>
    (a.featured ?? 50) - (b.featured ?? 50) || b.rating - a.rating || b.reviews - a.reviews,
  newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
  rating: (a, b) => b.rating - a.rating || b.reviews - a.reviews,
}

function matchesQuery(product, query) {
  if (!query) return true
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean)
  const haystack = [
    product.name,
    getCategory(product.category)?.label ?? '',
    product.tagline,
    product.description,
    product.badge ?? '',
    ...product.colors.map((color) => color.name),
  ]
    .join(' ')
    .toLowerCase()
  return tokens.every((token) => haystack.includes(token))
}

export default function Shop({
  route,
  wishlist,
  onToggleWishlist,
  onQuickView,
  onQuickAdd,
  onOpenInfo,
}) {
  const rawCategory = route.params.get('category') || 'all'
  const category = rawCategory !== 'all' && getCategory(rawCategory) ? rawCategory : 'all'
  const rawSort = route.params.get('sort') || 'featured'
  const sort = SORT_OPTIONS.some((option) => option.value === rawSort) ? rawSort : 'featured'
  const query = route.params.get('q') || ''
  const priceKey = route.params.get('price') || 'all'
  const priceRange = PRICE_RANGES.find((range) => range.value === priceKey) || PRICE_RANGES[0]

  const [filtersOpen, setFiltersOpen] = useState(false)
  const [searchDraft, setSearchDraft] = useState(query)
  const filtersRef = useRef(null)

  useEffect(() => {
    setSearchDraft(query)
  }, [query])

  useEffect(() => {
    setFiltersOpen(false)
  }, [category, sort, query, priceKey])

  const updateParams = (patch) => {
    const next = {}
    if (category !== 'all') next.category = category
    if (sort !== 'featured') next.sort = sort
    if (query) next.q = query
    if (priceKey !== 'all') next.price = priceKey
    Object.entries(patch).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '' || value === 'all' || value === 'featured') {
        delete next[key]
      } else {
        next[key] = value
      }
    })
    navigate(buildShopUrl(next))
  }

  const { visibleProducts: catalogProducts, getCount } = useCatalog()

  const visibleProducts = useMemo(() => {
    const filtered = catalogProducts.filter((product) => {
      const categoryMatch = category === 'all' || product.category === category
      const priceMatch = product.price >= priceRange.min && product.price <= priceRange.max
      const queryMatch = matchesQuery(product, query.trim())
      return categoryMatch && priceMatch && queryMatch
    })
    const sorter = SORTERS[sort] || SORTERS.featured
    return [...filtered].sort(sorter)
  }, [catalogProducts, category, priceRange, query, sort])

  const activeCategory = category !== 'all' ? getCategory(category) : null
  const heading = activeCategory ? activeCategory.label : query ? 'Hasil Pencarian' : 'Semua Produk'
  const description = activeCategory
    ? activeCategory.description
    : query
      ? `Menampilkan produk yang cocok dengan pencarian “${query}”.`
      : 'Seluruh koleksi KANA dalam satu tempat — dari jam tangan otomatis hingga perhiasan berlapis emas 18K. Setiap potong dibuat dalam jumlah terbatas.'

  const activeFilterCount =
    (category !== 'all' ? 1 : 0) + (priceKey !== 'all' ? 1 : 0) + (query.trim() ? 1 : 0)

  const resetAll = () => {
    setSearchDraft('')
    navigate(buildShopUrl(sort !== 'featured' ? { sort } : {}))
  }

  const handleSearchSubmit = (event) => {
    event.preventDefault()
    updateParams({ q: searchDraft.trim() || undefined })
  }

  return (
    <div className="shop">
      <div className="shop__hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <a href="#/">Beranda</a>
            <span aria-hidden="true">/</span>
            {activeCategory ? (
              <>
                <a href="#/shop">Semua Produk</a>
                <span aria-hidden="true">/</span>
                <span aria-current="page">{activeCategory.label}</span>
              </>
            ) : (
              <span aria-current="page">{query ? 'Hasil Pencarian' : 'Semua Produk'}</span>
            )}
          </nav>
          <div className="shop__hero-row">
            <div>
              <span className="eyebrow">Koleksi KANA</span>
              <h1 className="shop__title">{heading}</h1>
            </div>
            <p className="shop__desc">{description}</p>
          </div>
        </div>
      </div>

      <div className="container shop__layout">
        <aside
          ref={filtersRef}
          id="shop-filters"
          className={classNames('shop__filters', filtersOpen && 'is-open')}
          aria-label="Filter produk"
        >
          <div className="shop__filters-head">
            <span className="shop__filters-title">Filter</span>
            {activeFilterCount > 0 ? (
              <button type="button" className="shop__clear" onClick={resetAll}>
                Hapus semua
              </button>
            ) : null}
          </div>

          <form className="shop__search" onSubmit={handleSearchSubmit} role="search">
            <label htmlFor="shop-search" className="shop__filter-label">
              Cari produk
            </label>
            <div className="shop__search-field">
              <input
                id="shop-search"
                type="search"
                placeholder="Mis. jam tangan, emas, tote…"
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
              />
              <button type="submit" aria-label="Cari">
                <ArrowUpRight size={17} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </div>
          </form>

          <div className="shop__filter-group">
            <h2 className="shop__filter-label">Kategori</h2>
            <ul className="filter-list">
              <li>
                <button
                  type="button"
                  className={classNames('filter-option', category === 'all' && 'is-active')}
                  onClick={() => updateParams({ category: undefined })}
                  aria-pressed={category === 'all'}
                >
                  <span>Semua Produk</span>
                  <span className="filter-option__count">{catalogProducts.length}</span>
                </button>
              </li>
              {CATEGORIES.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={classNames('filter-option', category === item.id && 'is-active')}
                    onClick={() => updateParams({ category: item.id })}
                    aria-pressed={category === item.id}
                  >
                    <span>{item.label}</span>
                    <span className="filter-option__count">{getCount(item.id)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="shop__filter-group">
            <h2 className="shop__filter-label">Rentang harga</h2>
            <ul className="filter-list">
              {PRICE_RANGES.map((range) => {
                const active = priceKey === range.value || (range.value === 'all' && priceKey === 'all')
                return (
                  <li key={range.value}>
                    <button
                      type="button"
                      className={classNames('filter-option filter-option--price', active && 'is-active')}
                      onClick={() => updateParams({ price: range.value === 'all' ? undefined : range.value })}
                      aria-pressed={active}
                    >
                      <span>{range.label}</span>
                      {active ? <Check size={14} strokeWidth={2.2} aria-hidden="true" /> : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="shop__help">
            <span className="eyebrow eyebrow--plain">Butuh bantuan?</span>
            <p>Tim kami siap membantu memilih ukuran, warna, atau hadiah yang tepat.</p>
            <button type="button" className="link-arrow link-arrow--small" onClick={() => onOpenInfo('contact')}>
              Hubungi kami
              <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            className="btn btn--primary shop__filters-apply"
            onClick={() => setFiltersOpen(false)}
          >
            Lihat {visibleProducts.length} produk
          </button>
        </aside>

        <div className="shop__main">
          <div className="shop__toolbar">
            <p className="shop__count" aria-live="polite">
              {visibleProducts.length > 0 ? (
                <>
                  Menampilkan <strong>{visibleProducts.length}</strong> dari {catalogProducts.length} produk
                  {query.trim() ? (
                    <>
                      {' '}
                      untuk <em>“{query.trim()}”</em>
                    </>
                  ) : null}
                </>
              ) : (
                'Tidak ada produk yang cocok'
              )}
            </p>

            <div className="shop__toolbar-actions">
              <button
                type="button"
                className="shop__filter-toggle"
                onClick={() => setFiltersOpen((open) => !open)}
                aria-expanded={filtersOpen}
                aria-controls="shop-filters"
              >
                <SlidersHorizontal size={17} strokeWidth={1.7} aria-hidden="true" />
                Filter
                {activeFilterCount > 0 ? <span className="shop__filter-badge">{activeFilterCount}</span> : null}
              </button>

              <label className="sort-select">
                <span>Urutkan</span>
                <select
                  value={SORT_OPTIONS.some((option) => option.value === sort) ? sort : 'featured'}
                  onChange={(event) =>
                    updateParams({ sort: event.target.value === 'featured' ? undefined : event.target.value })
                  }
                  aria-label="Urutkan produk"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} strokeWidth={1.8} aria-hidden="true" />
              </label>
            </div>
          </div>

          {activeFilterCount > 0 ? (
            <div className="shop__chips" aria-label="Filter aktif">
              {activeCategory ? (
                <button
                  type="button"
                  className="chip"
                  onClick={() => updateParams({ category: undefined })}
                  aria-label={`Hapus filter kategori ${activeCategory.label}`}
                >
                  {activeCategory.label}
                  <X size={14} strokeWidth={2} aria-hidden="true" />
                </button>
              ) : null}
              {priceKey !== 'all' ? (
                <button
                  type="button"
                  className="chip"
                  onClick={() => updateParams({ price: undefined })}
                  aria-label={`Hapus filter harga ${priceRange.label}`}
                >
                  {priceRange.label}
                  <X size={14} strokeWidth={2} aria-hidden="true" />
                </button>
              ) : null}
              {query.trim() ? (
                <button
                  type="button"
                  className="chip"
                  onClick={() => updateParams({ q: undefined })}
                  aria-label={`Hapus pencarian ${query.trim()}`}
                >
                  “{query.trim()}”
                  <X size={14} strokeWidth={2} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ) : null}

          {visibleProducts.length > 0 ? (
            <div className="products-grid shop__grid">
              {visibleProducts.map((product, index) => (
                <div
                  className="shop__item"
                  key={`${product.id}-${category}-${sort}-${priceKey}-${query}`}
                  style={{ animationDelay: `${(index % 6) * 45}ms` }}
                >
                  <ProductCard
                    product={product}
                    wished={wishlist.includes(product.id)}
                    onToggleWishlist={onToggleWishlist}
                    onQuickView={onQuickView}
                    onQuickAdd={onQuickAdd}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="shop__empty">
              <span className="shop__empty-icon" aria-hidden="true">
                <SearchX size={28} strokeWidth={1.4} />
              </span>
              <h2>Belum ada produk yang cocok</h2>
              <p>
                Coba longgarkan filter harga, gunakan kata kunci yang lebih umum, atau jelajahi
                kategori lainnya.
              </p>
              <button type="button" className="btn btn--primary" onClick={resetAll}>
                Hapus Semua Filter
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
