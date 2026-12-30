/* Facet produk untuk filter lanjutan & kalkulator ongkir.
   Semua turunan dihitung dari data produk yang ada (warna, spesifikasi) sehingga
   tetap bekerja untuk produk lama maupun produk baru buatan Admin. */

export const LOW_STOCK_LIMIT = 5

export const COLOR_FAMILIES = [
  {
    id: 'gold',
    label: 'Emas & Rose Gold',
    swatch: '#c08a4e',
    pattern: /rose gold|\bgold\b|emas|kuningan|brass/i,
  },
  {
    id: 'silver',
    label: 'Perak & Steel',
    swatch: '#9aa1a8',
    pattern: /silver|sterling|steel|chrome|smoke/i,
  },
  {
    id: 'brown',
    label: 'Cokelat & Karamel',
    swatch: '#8b5a3c',
    pattern: /cognac|caramel|espresso|tortoise|rosewood|\bbrown\b|cokelat|\btan\b/i,
  },
  {
    id: 'black',
    label: 'Hitam & Gelap',
    swatch: '#26231f',
    pattern: /\bblack\b|onyx|noir|slate|gunmetal/i,
  },
  {
    id: 'neutral',
    label: 'Netral & Krem',
    swatch: '#d9cbb4',
    pattern: /\bsand\b|cream|ivory|blush|taupe|stone|white|natural|\bkrem\b/i,
  },
  {
    id: 'green',
    label: 'Hijau',
    swatch: '#5d6f50',
    pattern: /olive|teal|\bgreen\b|sage|hijau/i,
  },
  {
    id: 'blue',
    label: 'Biru',
    swatch: '#3d5a80',
    pattern: /navy|\bblue\b|biru/i,
  },
]

export const MATERIAL_FACETS = [
  { id: 'kulit', label: 'Kulit', pattern: /kulit|leather/i },
  { id: 'suede', label: 'Kulit Suede', pattern: /suede/i },
  { id: 'stainless', label: 'Stainless Steel', pattern: /stainless|316l|\bbaja\b/i },
  { id: 'titanium', label: 'Titanium', pattern: /titanium/i },
  { id: 'perak', label: 'Perak Sterling', pattern: /perak|sterling|\bsilver\b/i },
  { id: 'emas', label: 'Emas 18K Vermeil', pattern: /emas|\bgold\b|gold vermeil|rose gold|\b18k\b/i },
  { id: 'asetat', label: 'Asetat', pattern: /asetat|acetate/i },
  { id: 'kanvas', label: 'Kanvas & Kain', pattern: /kanvas|katun|polyester|kain/i },
]

/* Warna per produk untuk keluarga warna yang dipilih (bisa lebih dari satu, mis. "Rose Gold / Espresso"). */
export function colorFamiliesFor(color) {
  const name = typeof color === 'string' ? color : String(color?.name || '')
  const families = COLOR_FAMILIES.filter((family) => family.pattern.test(name)).map((family) => family.id)
  if (families.length > 0) return families
  // Fallback dari kecerahan kode hex bila nama warna tidak dikenali.
  const hex = typeof color === 'object' && color?.hex ? color.hex : ''
  const match = /^#([0-9a-f]{6})$/i.exec(hex)
  if (!match) return []
  const value = match[1]
  const r = parseInt(value.slice(0, 2), 16)
  const g = parseInt(value.slice(2, 4), 16)
  const b = parseInt(value.slice(4, 6), 16)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  if (max < 70) return ['black']
  if (max - min < 28) return max > 190 ? ['neutral'] : ['silver']
  if (r > b + 28 && r > 170 && g > 130) return ['gold']
  if (g >= r && g >= b) return ['green']
  if (b > r) return ['blue']
  if (r > g && g > b) return r > 170 ? ['brown'] : ['brown']
  return []
}

export function getProductColorFamilies(product) {
  const set = new Set()
  const colors = Array.isArray(product?.colors) ? product.colors : []
  colors.forEach((color) => {
    colorFamiliesFor(color).forEach((id) => set.add(id))
  })
  return [...set]
}

export function getMaterialText(product) {
  const specs = Array.isArray(product?.specs) ? product.specs : []
  const row = specs.find((spec) => Array.isArray(spec) && /material|bahan/i.test(String(spec[0] || '')))
  return row ? String(row[1] || '') : ''
}

export function getProductMaterialKeys(product) {
  const specs = Array.isArray(product?.specs) ? product.specs : []
  const text = [product?.name || '', getMaterialText(product), ...specs.map((spec) => (Array.isArray(spec) ? spec.join(' ') : ''))]
    .join(' ')
  const keys = []
  MATERIAL_FACETS.forEach((facet) => {
    if (facet.id === 'kulit') {
      if (/kulit|leather/i.test(text) && !/suede/i.test(text)) keys.push('kulit')
      return
    }
    if (facet.pattern.test(text)) keys.push(facet.id)
  })
  return keys
}

export function getProductMaterialLabel(product) {
  const text = getMaterialText(product)
  return text || 'Material pilihan'
}

const DEFAULT_WEIGHT_GRAMS = { watches: 350, bags: 650, eyewear: 220, jewelry: 180 }

/** Berat timbul produk (gram) dari baris spesifikasi "Berat", atau perkiraan per kategori. */
export function productWeightGrams(product) {
  const specs = Array.isArray(product?.specs) ? product.specs : []
  const row = specs.find((spec) => Array.isArray(spec) && /berat|weight/i.test(String(spec[0] || '')))
  const match = row ? /(\d+(?:[.,]\d+)?)\s*(kg|gram|g)\b/i.exec(String(row[1] || '')) : null
  if (match) {
    const value = Number(match[1].replace(',', '.'))
    if (Number.isFinite(value) && value > 0) {
      const unit = match[2].toLowerCase()
      return Math.round(unit === 'kg' ? value * 1000 : value)
    }
  }
  return DEFAULT_WEIGHT_GRAMS[product?.category] || 400
}

export function cartWeightGrams(items) {
  const lines = Array.isArray(items) ? items : []
  const total = lines.reduce((sum, item) => {
    const product = item?.product
    const qty = Math.max(0, Number(item?.qty) || 0)
    if (!product || qty < 1) return sum
    return sum + productWeightGrams(product) * qty
  }, 0)
  return total
}

export function getStockState(product) {
  const stock = Math.max(0, Number(product?.stock) || 0)
  if (stock <= 0) return 'out'
  if (stock <= LOW_STOCK_LIMIT) return 'low'
  return 'in'
}
