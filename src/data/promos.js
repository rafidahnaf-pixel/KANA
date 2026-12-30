/* Promo & voucher KANA — satu modul untuk server (validasi resmi) dan peramban
   (pratinjau diskon langsung di checkout). Diskon selalu dihitung ulang di server. */
import { formatIDR } from '../lib/utils.js'

export const PROMOS = [
  {
    code: 'KANA10',
    kind: 'percent',
    value: 10,
    maxDiscount: 300000,
    minSpend: 500000,
    label: 'Diskon 10%',
    labelEn: '10% off',
    desc: 'Diskon 10% maksimal Rp300.000 untuk belanja minimal Rp500.000.',
    descEn: '10% off up to Rp300,000 on orders of at least Rp500,000.',
    validUntil: '2027-12-31',
  },
  {
    code: 'HEMAT50',
    kind: 'fixed',
    value: 50000,
    minSpend: 750000,
    label: 'Potongan Rp50.000',
    labelEn: 'Rp50,000 off',
    desc: 'Potongan langsung Rp50.000 untuk belanja minimal Rp750.000.',
    descEn: 'Flat Rp50,000 off on orders of at least Rp750,000.',
    validUntil: '2027-12-31',
  },
  {
    code: 'MERDEKA17',
    kind: 'percent',
    value: 17,
    maxDiscount: 170000,
    minSpend: 1000000,
    label: 'Diskon 17%',
    labelEn: '17% off',
    desc: 'Diskon 17% maksimal Rp170.000 untuk belanja minimal Rp1.000.000.',
    descEn: '17% off up to Rp170,000 on orders of at least Rp1,000,000.',
    validUntil: '2027-12-31',
  },
  {
    code: 'GRATISONGKIR',
    kind: 'shipping',
    minSpend: 0,
    label: 'Gratis Ongkir',
    labelEn: 'Free Shipping',
    desc: 'Ongkos kirim layanan apa pun menjadi gratis untuk pesanan ini.',
    descEn: 'Free shipping with any service for this order.',
    validUntil: '2027-12-31',
  },
]

export function normalizePromoCode(value) {
  return String(value || '').trim().toUpperCase().replace(/\s+/g, '')
}

export function findPromo(rawCode) {
  const code = normalizePromoCode(rawCode)
  if (!code) return null
  return PROMOS.find((promo) => promo.code === code) || null
}

export function isPromoExpired(promo, now = new Date()) {
  if (!promo?.validUntil) return false
  const end = new Date(`${promo.validUntil}T23:59:59+07:00`).getTime()
  return Number.isFinite(end) && now.getTime() > end
}

/**
 * Menilai satu kode promo terhadap subtotal & ongkir saat ini.
 * @returns {{ok: boolean, code: string, promo: object|null, discount: number, shippingDiscount: number,
 *   error?: string, errorEn?: string}}
 */
export function evaluatePromo({ code, subtotal = 0, shippingCost = 0, now = new Date() } = {}) {
  const normalized = normalizePromoCode(code)
  const empty = { ok: false, code: normalized, promo: null, discount: 0, shippingDiscount: 0 }
  if (!normalized) {
    return { ...empty, error: 'Masukkan kode promo terlebih dahulu.', errorEn: 'Enter a promo code first.' }
  }
  const promo = findPromo(normalized)
  if (!promo) {
    return {
      ...empty,
      error: 'Kode promo tidak ditemukan. Periksa kembali penulisannya.',
      errorEn: 'Promo code not found. Please check the spelling.',
    }
  }
  if (isPromoExpired(promo, now)) {
    return { ...empty, promo, error: 'Kode promo ini sudah berakhir masa berlakunya.', errorEn: 'This promo code has expired.' }
  }
  const spend = Math.max(0, Number(subtotal) || 0)
  if (spend < promo.minSpend) {
    return {
      ...empty,
      promo,
      error: `Minimal belanja ${formatIDR(promo.minSpend)} untuk memakai kode ${promo.code}.`,
      errorEn: `A minimum spend of ${formatIDR(promo.minSpend)} is required for ${promo.code}.`,
    }
  }
  if (promo.kind === 'shipping') {
    const shipping = Math.max(0, Number(shippingCost) || 0)
    if (shipping <= 0) {
      return {
        ...empty,
        promo,
        ok: false,
        error: 'Ongkos kirim pesanan ini sudah gratis — kode tidak memberi potongan tambahan.',
        errorEn: 'Shipping on this order is already free — the code gives no extra discount.',
      }
    }
    return {
      ok: true,
      code: promo.code,
      promo,
      discount: 0,
      shippingDiscount: shipping,
    }
  }
  let discount = 0
  if (promo.kind === 'percent') {
    discount = Math.round((spend * promo.value) / 100 / 100) * 100
    if (promo.maxDiscount) discount = Math.min(discount, promo.maxDiscount)
  } else {
    discount = Math.min(promo.value, spend)
  }
  if (discount <= 0) {
    return {
      ...empty,
      promo,
      error: 'Kode promo tidak memberi potongan untuk pesanan ini.',
      errorEn: 'This promo code gives no discount for this order.',
    }
  }
  return { ok: true, code: promo.code, promo, discount, shippingDiscount: 0 }
}

export function promoLabel(promo, lang = 'id') {
  if (!promo) return ''
  return lang === 'en' ? promo.labelEn || promo.label : promo.label
}

export function promoDescription(promo, lang = 'id') {
  if (!promo) return ''
  return lang === 'en' ? promo.descEn || promo.desc : promo.desc
}
