import {
  ALL_PRODUCT_IMAGES,
  IMAGE_LIBRARY,
  PRODUCTS,
  getCategory,
} from './products.js'

export const LOW_STOCK_THRESHOLD = 5
export const MAX_PRODUCT_STOCK = 9999
export const BADGES = ['New', 'Bestseller', 'Limited']

const ALL_IMAGE_SET = new Set(ALL_PRODUCT_IMAGES)
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const HEX_PATTERN = /^#[0-9a-f]{6}$/i
const MAX_PRICE = 500000000

const IMAGE_LABELS = {
  '/images/watch-rose-teal.jpg': 'Jam · Rose & Teal',
  '/images/watch-leather-noir.jpg': 'Jam · Leather Noir',
  '/images/watch-classic-warm.jpg': 'Jam · Classic Warm',
  '/images/watch-steel-white.jpg': 'Jam · Steel White',
  '/images/watch-blue-wood.jpg': 'Jam · Blue & Wood',
  '/images/watch-on-wrist.jpg': 'Jam · On Wrist',
  '/images/bag-woven-tan.jpg': 'Tas · Woven Tan',
  '/images/bag-teal.jpg': 'Tas · Deep Teal',
  '/images/bag-backpack.jpg': 'Tas · Backpack',
  '/images/bag-croc.jpg': 'Tas · Croc Embossed',
  '/images/flatlay.jpg': 'Tas · Flatlay',
  '/images/street-style.jpg': 'Tas · Street Style',
  '/images/eye-round.jpg': 'Kacamata · Round',
  '/images/eye-sea.jpg': 'Kacamata · Round Sea',
  '/images/eye-wayfarer.jpg': 'Kacamata · Wayfarer',
  '/images/eye-wayfarer-lifestyle.jpg': 'Kacamata · Wayfarer Lifestyle',
  '/images/eye-cat-eye.jpg': 'Kacamata · Cat-Eye',
  '/images/eye-round-lifestyle.jpg': 'Kacamata · Round Lifestyle',
  '/images/jewel-layered.jpg': 'Perhiasan · Layered',
  '/images/jewel-layered-alt.jpg': 'Perhiasan · Layered Alt',
  '/images/jewel-ring.jpg': 'Perhiasan · Signet Ring',
  '/images/jewel-chain.jpg': 'Perhiasan · Chain',
  '/images/jewel-crescent.jpg': 'Perhiasan · Crescent',
  '/images/jewel-heart.jpg': 'Perhiasan · Heart',
}

export function getImageLabel(path) {
  return IMAGE_LABELS[path] || path.split('/').pop() || 'Gambar produk'
}

function textOf(value, max = 4000) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function wholeNumber(value, min, max, fallback) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, Math.round(number)))
}

function cloneSeedProduct(product) {
  return {
    ...product,
    colors: product.colors.map((color) => ({ ...color })),
    images: [...product.images],
    specs: product.specs.map((spec) => [...spec]),
  }
}

export function cloneSeedCatalog() {
  return PRODUCTS.map(cloneSeedProduct)
}

/**
 * Membersihkan satu produk dari penyimpanan lokal atau dari data contoh.
 * Mengembalikan null jika produk tidak memiliki identitas minimum yang aman.
 */
export function sanitizeProduct(raw) {
  if (!raw || typeof raw !== 'object') return null
  const id = typeof raw.id === 'string' ? raw.id.trim().toLowerCase() : ''
  const name = textOf(raw.name, 70)
  const category = typeof raw.category === 'string' && getCategory(raw.category) ? raw.category : null
  const price = Number(raw.price)

  if (!ID_PATTERN.test(id) || !category || name.length < 2) return null
  if (!Number.isFinite(price) || price < 50000 || price > MAX_PRICE) return null

  const slug = typeof raw.slug === 'string' && ID_PATTERN.test(raw.slug) ? raw.slug : id
  const compareNumber = Number(raw.compareAt)
  const compareAt =
    raw.compareAt != null && Number.isFinite(compareNumber) && compareNumber > price && compareNumber <= MAX_PRICE
      ? Math.round(compareNumber)
      : null
  const badge = BADGES.includes(raw.badge) ? raw.badge : null

  const rawColors = Array.isArray(raw.colors) ? raw.colors : []
  const seenColors = new Set()
  const colors = []
  rawColors.forEach((color) => {
    if (!color || typeof color !== 'object' || colors.length >= 6) return
    const colorName = textOf(color.name, 40)
    const hex = typeof color.hex === 'string' ? color.hex.trim().toLowerCase() : ''
    if (colorName.length < 2 || !HEX_PATTERN.test(hex)) return
    const key = colorName.toLowerCase()
    if (seenColors.has(key)) return
    seenColors.add(key)
    colors.push({ name: colorName, hex })
  })
  if (colors.length === 0) colors.push({ name: 'Original', hex: '#b0613c' })

  const library = IMAGE_LIBRARY[category] || []
  const rawImages = Array.isArray(raw.images) ? raw.images : []
  const seenImages = new Set()
  const images = []
  rawImages.forEach((image) => {
    if (typeof image !== 'string' || !ALL_IMAGE_SET.has(image) || seenImages.has(image) || images.length >= 2) return
    seenImages.add(image)
    images.push(image)
  })
  if (images.length === 0) images.push(library[0] || IMAGE_LIBRARY.watches[0])

  const rawSpecs = Array.isArray(raw.specs) ? raw.specs : []
  const specs = []
  rawSpecs.forEach((spec) => {
    if (specs.length >= 8) return
    const label = Array.isArray(spec) ? textOf(spec[0], 60) : textOf(spec?.label, 60)
    const value = Array.isArray(spec) ? textOf(spec[1], 220) : textOf(spec?.value, 220)
    if (label && value) specs.push([label, value])
  })

  const featuredNumber = Number(raw.featured)
  const featured =
    raw.featured != null && raw.featured !== false && Number.isFinite(featuredNumber) && featuredNumber > 0
      ? Math.round(featuredNumber)
      : null

  const dateValue = typeof raw.createdAt === 'string' ? raw.createdAt : ''
  const createdAt = Number.isNaN(new Date(dateValue).getTime()) ? new Date().toISOString() : dateValue

  return {
    id,
    slug,
    name,
    category,
    price: Math.round(price),
    stock: wholeNumber(raw.stock, 0, MAX_PRODUCT_STOCK, 10),
    status: raw.status === 'draft' ? 'draft' : 'active',
    compareAt,
    badge,
    rating: Math.min(5, Math.max(0, Number(raw.rating) || 0)),
    reviews: wholeNumber(raw.reviews, 0, 1000000, 0),
    tagline: textOf(raw.tagline, 140),
    description: textOf(raw.description, 1600),
    colors,
    images,
    specs,
    care: textOf(raw.care, 800),
    isNew: badge === 'New',
    isBestseller: badge === 'Bestseller',
    isLimited: badge === 'Limited',
    featured,
    createdAt,
  }
}

export function slugifyProductName(name) {
  return (
    textOf(name, 120)
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .replace(/-{2,}/g, '-')
      .slice(0, 58) || 'produk'
  )
}

export function makeUniqueSlug(name, products) {
  const base = slugifyProductName(name)
  const taken = new Set()
  products.forEach((product) => {
    taken.add(product.id)
    taken.add(product.slug)
  })
  if (!taken.has(base)) return base
  let counter = 2
  while (taken.has(`${base}-${counter}`)) counter += 1
  return `${base}-${counter}`
}

/**
 * Memvalidasi input formulir admin dan menyusun produk final.
 * `editingId` null berarti produk baru.
 */
export function normalizeProductInput(input, products, editingId = null) {
  const errors = {}
  const source = input && typeof input === 'object' ? input : {}

  const name = textOf(source.name, 120).replace(/\s+/g, ' ')
  if (name.length < 3) errors.name = 'Nama produk minimal 3 karakter.'
  else if (name.length > 70) errors.name = 'Nama produk maksimal 70 karakter.'

  const category = textOf(source.category, 30)
  if (!getCategory(category)) errors.category = 'Pilih kategori yang tersedia.'

  const priceRaw = String(source.price ?? '').trim()
  const price = Number(priceRaw)
  if (!/^\d+$/.test(priceRaw) || !Number.isFinite(price) || price < 50000) {
    errors.price = 'Masukkan harga jual minimal Rp50.000 (hanya angka).'
  } else if (price > MAX_PRICE) {
    errors.price = 'Harga jual maksimal Rp500.000.000.'
  }

  const compareRaw = String(source.compareAt ?? '').trim()
  let compareAt = null
  if (compareRaw !== '') {
    const compareNumber = Number(compareRaw)
    if (!/^\d+$/.test(compareRaw) || !Number.isFinite(compareNumber)) {
      errors.compareAt = 'Harga coret harus berupa angka.'
    } else if (compareNumber <= price) {
      errors.compareAt = 'Harga coret harus lebih tinggi dari harga jual.'
    } else if (compareNumber > MAX_PRICE) {
      errors.compareAt = 'Harga coret maksimal Rp500.000.000.'
    } else {
      compareAt = compareNumber
    }
  }

  const badgeRaw = textOf(source.badge, 20)
  if (badgeRaw && !BADGES.includes(badgeRaw)) errors.badge = 'Pilih label yang tersedia.'
  const badge = BADGES.includes(badgeRaw) ? badgeRaw : null

  const tagline = textOf(source.tagline, 200).replace(/\s+/g, ' ')
  if (tagline.length < 8) errors.tagline = 'Tagline minimal 8 karakter.'
  else if (tagline.length > 140) errors.tagline = 'Tagline maksimal 140 karakter.'

  const description = textOf(source.description, 3000)
  if (description.length < 30) errors.description = 'Deskripsi minimal 30 karakter.'
  else if (description.length > 1500) errors.description = 'Deskripsi maksimal 1.500 karakter.'

  const care = textOf(source.care, 2000)
  if (care.length < 10) errors.care = 'Panduan perawatan minimal 10 karakter.'
  else if (care.length > 800) errors.care = 'Panduan perawatan maksimal 800 karakter.'

  const stockRaw = String(source.stock ?? '').trim()
  const stock = Number(stockRaw)
  if (!/^\d+$/.test(stockRaw) || !Number.isFinite(stock)) {
    errors.stock = 'Stok harus berupa bilangan bulat 0 atau lebih.'
  } else if (stock > MAX_PRODUCT_STOCK) {
    errors.stock = `Stok maksimal ${MAX_PRODUCT_STOCK.toLocaleString('id-ID')} unit.`
  }

  const status = source.status === 'draft' ? 'draft' : 'active'

  const rawColors = Array.isArray(source.colors) ? source.colors : []
  const colors = []
  const colorNames = new Set()
  if (rawColors.length === 0) {
    errors.colors = 'Tambahkan minimal satu pilihan warna.'
  } else if (rawColors.length > 4) {
    errors.colors = 'Maksimal 4 pilihan warna untuk setiap produk.'
  } else {
    for (const color of rawColors) {
      const colorName = textOf(color?.name, 80).replace(/\s+/g, ' ')
      const hex = textOf(color?.hex, 10).toLowerCase()
      if (colorName.length < 2 || colorName.length > 40) {
        errors.colors = 'Setiap nama warna harus 2–40 karakter.'
      } else if (!HEX_PATTERN.test(hex)) {
        errors.colors = 'Kode warna tidak valid. Gunakan pemilih warna untuk memperbaikinya.'
      } else if (colorNames.has(colorName.toLowerCase())) {
        errors.colors = 'Nama warna tidak boleh sama.'
      } else {
        colorNames.add(colorName.toLowerCase())
        colors.push({ name: colorName, hex })
      }
    }
  }

  const rawImages = Array.isArray(source.images) ? source.images : []
  const cover = textOf(rawImages[0], 200)
  const hover = textOf(rawImages[1], 200)
  const images = []
  const library = IMAGE_LIBRARY[category] || []
  if (!library.includes(cover)) {
    errors.images = 'Pilih gambar utama dari pustaka foto kategori yang dipilih.'
  } else if (hover && !library.includes(hover)) {
    errors.images = 'Gambar kedua tidak dikenali untuk kategori ini.'
  } else if (hover && hover === cover) {
    errors.images = 'Gambar kedua harus berbeda dari gambar utama.'
  } else {
    images.push(cover)
    if (hover) images.push(hover)
  }

  const rawSpecs = Array.isArray(source.specs) ? source.specs : []
  const specs = []
  if (rawSpecs.length === 0) {
    errors.specs = 'Tambahkan minimal satu baris spesifikasi.'
  } else if (rawSpecs.length > 8) {
    errors.specs = 'Maksimal 8 baris spesifikasi.'
  } else {
    for (const spec of rawSpecs) {
      const label = textOf(spec?.label, 100).replace(/\s+/g, ' ')
      const value = textOf(spec?.value, 300)
      if (label.length < 2 || label.length > 60) {
        errors.specs = 'Setiap label spesifikasi harus 2–60 karakter.'
      } else if (value.length < 2 || value.length > 220) {
        errors.specs = 'Setiap nilai spesifikasi harus 2–220 karakter.'
      } else {
        specs.push([label, value])
      }
    }
  }

  const existing = editingId ? products.find((product) => product.id === editingId) : null
  if (editingId && !existing) {
    return { ok: false, errors: { form: 'Produk yang ingin diubah tidak ditemukan. Mungkin sudah dihapus.' } }
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors }

  const nextFeatured =
    products.reduce((highest, product) => {
      const rank = Number(product.featured)
      return Number.isFinite(rank) && rank > 0 ? Math.max(highest, rank) : highest
    }, 0) + 1

  const id = existing ? existing.id : makeUniqueSlug(name, products)
  const slug = existing ? existing.slug : id
  const featured = source.featured
    ? (existing && Number.isFinite(existing.featured) && existing.featured > 0
        ? existing.featured
        : nextFeatured)
    : null

  const product = sanitizeProduct({
    id,
    slug,
    name,
    category,
    price,
    compareAt,
    badge,
    stock,
    status,
    rating: existing?.rating ?? 0,
    reviews: existing?.reviews ?? 0,
    tagline,
    description,
    colors,
    images,
    specs,
    care,
    featured,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  })

  if (!product) {
    return { ok: false, errors: { form: 'Produk tidak dapat disimpan. Periksa kembali seluruh isian.' } }
  }
  return { ok: true, errors: {}, product }
}
