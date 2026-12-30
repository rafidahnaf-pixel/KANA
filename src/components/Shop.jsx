import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, Check, ChevronDown, SearchX, SlidersHorizontal, X } from 'lucide-react'
import ProductCard from './ProductCard'
import { CATEGORIES, getCategory } from '../data/products'
import {
  COLOR_FAMILIES,
  LOW_STOCK_LIMIT,
  MATERIAL_FACETS,
  getProductColorFamilies,
  getProductMaterialKeys,
} from '../data/facets'
import { useCatalog } from '../context/CatalogContext'
import { buildShopUrl, navigate } from '../hooks'
import { classNames, discountPercent } from '../lib/utils'
import { useI18n } from '../context/I18nContext'

const SORT_OPTIONS = [
  { value: 'featured', label: 'Unggulan' },
  { value: 'newest', label: 'Terbaru' },
  { value: 'price-asc', label: 'Harga: terendah ke tertinggi' },
  { value: 'price-desc', label: 'Harga: tertinggi ke terendah' },
  { value: 'rating', label: 'Rating tertinggi' },
  { value: 'popular', label: 'Paling banyak diulas' },
  { value: 'discount', label: 'Diskon terbesar' },
]

const STOCK_OPTIONS = [
  { value: 'all', label: 'Semua ketersediaan' },
  { value: 'in', label: 'Tersedia' },
  { value: 'low', label: `Stok menipis (≤ ${LOW_STOCK_LIMIT})` },
  { value: 'out', label: 'Habis' },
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
  popular: (a, b) => (b.reviews || 0) - (a.reviews || 0) || b.rating - a.rating,
  discount: (a, b) =>
    discountPercent(b.price, b.compareAt) - discountPercent(a.price, a.compareAt) ||
    a.price - b.price,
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
  const { t, isEn } = useI18n()
  const rawCategory = route.params.get('category') || 'all'
  const category = rawCategory !== 'all' && getCategory(rawCategory) ? rawCategory : 'all'
  const rawSort = route.params.get('sort') || 'featured'
  const sort = SORT_OPTIONS.some((option) => option.value === rawSort) ? rawSort : 'featured'
  const query = route.params.get('q') || ''
  const priceKey = route.params.get('price') || 'all'
  const priceRange = PRICE_RANGES.find((range) => range.value === priceKey) || PRICE_RANGES[0]
  const rawColor = route.params.get('color') || ''
  const colorFamily = COLOR_FAMILIES.find((family) => family.id === rawColor) || null
  const rawMaterial = route.params.get('material') || ''
  const materialKey = MATERIAL_FACETS.some((facet) => facet.id === rawMaterial) ? rawMaterial : ''
  const materialFacet = MATERIAL_FACETS.find((facet) => facet.id === materialKey) || null
  const stockKey = STOCK_OPTIONS.some((option) => option.value === (route.params.get('stock') || 'all'))
    ? route.params.get('stock') || 'all'
    : 'all'
  const stockOption = STOCK_OPTIONS.find((option) => option.value === stockKey) || STOCK_OPTIONS[0]

  const [filtersOpen, setFiltersOpen] = useState(false)
  const [searchDraft, setSearchDraft] = useState(query)
  const filtersRef = useRef(null)

  useEffect(() => {
    setSearchDraft(query)
  }, [query])

  useEffect(() => {
    setFiltersOpen(false)
  }, [category, sort, query, priceKey, rawColor, materialKey, stockKey])

  useEffect(() => {
    if (!filtersOpen) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') setFiltersOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [filtersOpen])

  const updateParams = (patch) => {
    const next = {}
    if (category !== 'all') next.category = category
    if (sort !== 'featured') next.sort = sort
    if (query) next.q = query
    if (priceKey !== 'all') next.price = priceKey
    if (colorFamily) next.color = colorFamily.id
    if (materialFacet) next.material = materialFacet.id
    if (stockKey !== 'all') next.stock = stockKey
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

  const stockCounts = useMemo(() => {
    const counts = { in: 0, low: 0, out: 0 }
    catalogProducts.forEach((product) => {
      const stock = Number(product.stock) || 0
      if (stock <= 0) counts.out += 1
      else {
        counts.in += 1
        if (stock <= LOW_STOCK_LIMIT) counts.low += 1
      }
    })
    return counts
  }, [catalogProducts])

  const visibleProducts = useMemo(() => {
    const filtered = catalogProducts.filter((product) => {
      const categoryMatch = category === 'all' || product.category === category
      const priceMatch = product.price >= priceRange.min && product.price <= priceRange.max
      const queryMatch = matchesQuery(product, query.trim())
      const colorMatch = !colorFamily || getProductColorFamilies(product).includes(colorFamily.id)
      const materialMatch = !materialFacet || getProductMaterialKeys(product).includes(materialFacet.id)
      const stock = Number(product.stock) || 0
      const stockMatch =
        stockKey === 'all' ||
        (stockKey === 'in' && stock > 0) ||
        (stockKey === 'low' && stock > 0 && stock <= LOW_STOCK_LIMIT) ||
        (stockKey === 'out' && stock <= 0)
      return categoryMatch && priceMatch && queryMatch && colorMatch && materialMatch && stockMatch
    })
    const sorter = SORTERS[sort] || SORTERS.featured
    return [...filtered].sort(sorter)
  }, [catalogProducts, category, priceRange, query, sort, colorFamily, materialFacet, stockKey])

  const activeCategory = category !== 'all' ? getCategory(category) : null
  const activeCategoryLabel = activeCategory ? (isEn ? activeCategory.labelEn || activeCategory.label : activeCategory.label) : ''
  const heading = activeCategory ? activeCategoryLabel : query ? t('Hasil Pencarian') : t('Semua Produk')
  const description = activeCategory
    ? (isEn ? activeCategory.descriptionEn || activeCategory.description : activeCategory.description)
    : query
      ? isEn
        ? `Showing products matching “${query}”.`
        : `Menampilkan produk yang cocok dengan pencarian “${query}”.`
      : isEn
        ? 'The entire KANA collection in one place — from automatic watches to 18K gold vermeil jewelry. Every piece is made in limited batches.'
        : 'Seluruh koleksi KANA dalam satu tempat — dari jam tangan otomatis hingga perhiasan berlapis emas 18K. Setiap potong dibuat dalam jumlah terbatas.'

  const activeFilterCount =
    (category !== 'all' ? 1 : 0) +
    (priceKey !== 'all' ? 1 : 0) +
    (query.trim() ? 1 : 0) +
    (colorFamily ? 1 : 0) +
    (materialFacet ? 1 : 0) +
    (stockKey !== 'all' ? 1 : 0)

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
            <a href="#/">{t('Beranda')}</a>
            <span aria-hidden="true">/</span>
            {activeCategory ? (
              <>
                <a href="#/shop">{t('Semua Produk')}</a>
                <span aria-hidden="true">/</span>
                <span aria-current="page">{activeCategoryLabel}</span>
              </>
            ) : (
              <span aria-current="page">{query ? t('Hasil Pencarian') : t('Semua Produk')}</span>
            )}
          </nav>
          <div className="shop__hero-row">
            <div>
              <span className="eyebrow">{t('Koleksi KANA')}</span>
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
          aria-label={t('Filter produk')}
        >
          <div className="shop__filters-head">
            <span className="shop__filters-title">{t('Filter')}</span>
            <span className="shop__filters-head-actions">
              {activeFilterCount > 0 ? (
                <button type="button" className="shop__clear" onClick={resetAll}>
                  {t('Hapus semua')}
                </button>
              ) : null}
              <button
                type="button"
                className="shop__filters-close"
                onClick={() => setFiltersOpen(false)}
                aria-label={t('Tutup filter')}
              >
                <X size={18} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </span>
          </div>

          <form className="shop__search" onSubmit={handleSearchSubmit} role="search">
            <label htmlFor="shop-search" className="shop__filter-label">
              {t('Cari produk')}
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
            <h2 className="shop__filter-label">{t('Kategori')}</h2>
            <ul className="filter-list">
              <li>
                <button
                  type="button"
                  className={classNames('filter-option', category === 'all' && 'is-active')}
                  onClick={() => updateParams({ category: undefined })}
                  aria-pressed={category === 'all'}
                >
                  <span>{t('Semua Produk')}</span>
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
                    <span>{isEn ? item.labelEn || item.label : item.label}</span>
                    <span className="filter-option__count">{getCount(item.id)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="shop__filter-group">
            <h2 className="shop__filter-label">{t('Rentang harga')}</h2>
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
                      <span>{t(range.label)}</span>
                      {active ? <Check size={14} strokeWidth={2.2} aria-hidden="true" /> : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="shop__filter-group">
            <h2 className="shop__filter-label">{t('Keluarga warna')}</h2>
            <ul className="filter-swatches">
              {COLOR_FAMILIES.map((family) => {
                const active = colorFamily?.id === family.id
                return (
                  <li key={family.id}>
                    <button
                      type="button"
                      className={classNames('filter-swatch', active && 'is-active')}
                      onClick={() => updateParams({ color: active ? undefined : family.id })}
                      aria-pressed={active}
                    >
                      <span
                        className="filter-swatch__dot"
                        style={{ background: family.swatch }}
                        aria-hidden="true"
                      />
                      <span>{t(family.label)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="shop__filter-group">
            <h2 className="shop__filter-label">{t('Material')}</h2>
            <ul className="filter-chips">
              {MATERIAL_FACETS.map((facet) => {
                const active = materialKey === facet.id
                return (
                  <li key={facet.id}>
                    <button
                      type="button"
                      className={classNames('filter-chip', active && 'is-active')}
                      onClick={() => updateParams({ material: active ? undefined : facet.id })}
                      aria-pressed={active}
                    >
                      {t(facet.label)}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="shop__filter-group">
            <h2 className="shop__filter-label">{t('Ketersediaan stok')}</h2>
            <ul className="filter-list">
              {STOCK_OPTIONS.map((option) => {
                const active = stockKey === option.value
                const count =
                  option.value === 'all'
                    ? catalogProducts.length
                    : stockCounts[option.value] || 0
                return (
                  <li key={option.value}>
                    <button
                      type="button"
                      className={classNames('filter-option', active && 'is-active')}
                      onClick={() =>
                        updateParams({ stock: option.value === 'all' ? undefined : option.value })
                      }
                      aria-pressed={active}
                    >
                      <span>{t(option.label)}</span>
                      <span className="filter-option__count">{count}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="shop__help">
            <span className="eyebrow eyebrow--plain">{t('Butuh bantuan?')}</span>
            <p>{t('Tim kami siap membantu memilih ukuran, warna, atau hadiah yang tepat.')}</p>
            <button type="button" className="link-arrow link-arrow--small" onClick={() => onOpenInfo('contact')}>
              {t('Hubungi kami')}
              <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            className="btn btn--primary shop__filters-apply"
            onClick={() => setFiltersOpen(false)}
          >
            {t('Lihat {count} produk', { count: visibleProducts.length })}
          </button>
        </aside>

        <div className="shop__main">
          <div className="shop__toolbar">
            <p className="shop__count" aria-live="polite">
              {visibleProducts.length > 0 ? (
                isEn ? (
                  <>
                    Showing <strong>{visibleProducts.length}</strong> of {catalogProducts.length} products
                    {query.trim() ? (
                      <>
                        {' '}
                        for <em>“{query.trim()}”</em>
                      </>
                    ) : null}
                  </>
                ) : (
                  <>
                    Menampilkan <strong>{visibleProducts.length}</strong> dari {catalogProducts.length} produk
                    {query.trim() ? (
                      <>
                        {' '}
                        untuk <em>“{query.trim()}”</em>
                      </>
                    ) : null}
                  </>
                )
              ) : (
                t('Tidak ada produk yang cocok')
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
                {t('Filter')}
                {activeFilterCount > 0 ? <span className="shop__filter-badge">{activeFilterCount}</span> : null}
              </button>

              <label className="sort-select">
                <span>{t('Urutkan')}</span>
                <select
                  value={SORT_OPTIONS.some((option) => option.value === sort) ? sort : 'featured'}
                  onChange={(event) =>
                    updateParams({ sort: event.target.value === 'featured' ? undefined : event.target.value })
                  }
                  aria-label={t('Urutkan produk')}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {t(option.label)}
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} strokeWidth={1.8} aria-hidden="true" />
              </label>
            </div>
          </div>

          {activeFilterCount > 0 ? (
            <div className="shop__chips" aria-label={t('Filter aktif')}>
              {activeCategory ? (
                <button
                  type="button"
                  className="chip"
                  onClick={() => updateParams({ category: undefined })}
                  aria-label={t('Hapus filter kategori {label}', { label: activeCategoryLabel })}
                >
                  {activeCategoryLabel}
                  <X size={14} strokeWidth={2} aria-hidden="true" />
                </button>
              ) : null}
              {priceKey !== 'all' ? (
                <button
                  type="button"
                  className="chip"
                  onClick={() => updateParams({ price: undefined })}
                  aria-label={t('Hapus filter harga {label}', { label: t(priceRange.label) })}
                >
                  {t(priceRange.label)}
                  <X size={14} strokeWidth={2} aria-hidden="true" />
                </button>
              ) : null}
              {query.trim() ? (
                <button
                  type="button"
                  className="chip"
                  onClick={() => updateParams({ q: undefined })}
                  aria-label={t('Hapus pencarian {q}', { q: query.trim() })}
                >
                  “{query.trim()}”
                  <X size={14} strokeWidth={2} aria-hidden="true" />
                </button>
              ) : null}
              {colorFamily ? (
                <button
                  type="button"
                  className="chip"
                  onClick={() => updateParams({ color: undefined })}
                  aria-label={t('Hapus filter warna {label}', { label: t(colorFamily.label) })}
                >
                  <span
                    className="chip__dot"
                    style={{ background: colorFamily.swatch }}
                    aria-hidden="true"
                  />
                  {t(colorFamily.label)}
                  <X size={14} strokeWidth={2} aria-hidden="true" />
                </button>
              ) : null}
              {materialFacet ? (
                <button
                  type="button"
                  className="chip"
                  onClick={() => updateParams({ material: undefined })}
                  aria-label={t('Hapus filter material {label}', { label: t(materialFacet.label) })}
                >
                  {t(materialFacet.label)}
                  <X size={14} strokeWidth={2} aria-hidden="true" />
                </button>
              ) : null}
              {stockKey !== 'all' ? (
                <button
                  type="button"
                  className="chip"
                  onClick={() => updateParams({ stock: undefined })}
                  aria-label={t('Hapus filter stok {label}', { label: t(stockOption.label) })}
                >
                  {t('Stok: {label}', { label: t(stockOption.label) })}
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
                  key={`${product.id}-${category}-${sort}-${priceKey}-${query}-${rawColor}-${materialKey}-${stockKey}`}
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
              <h2>{t('Belum ada produk yang cocok')}</h2>
              <p>
                {t('Coba longgarkan filter harga, gunakan kata kunci yang lebih umum, atau jelajahi kategori lainnya.')}
              </p>
              <button type="button" className="btn btn--primary" onClick={resetAll}>
                {t('Hapus Semua Filter')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
