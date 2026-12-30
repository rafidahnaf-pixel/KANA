/* Kalkulator ongkos kirim KANA — dipakai bersama oleh server (perhitungan resmi)
   dan peramban (tampilan estimasi langsung di checkout). Tarif ditentukan oleh
   provinsi tujuan (zona), layanan, kurir, dan berat timbul paket. */
import { FREE_SHIPPING_THRESHOLD } from './products.js'
import {
  COD_MAX_TOTAL,
  PAYMENT_METHODS,
  SHIPPING_COURIERS,
  SHIPPING_OPTIONS,
  SHIPPING_ZONES,
} from './content.js'

export const DEFAULT_COURIER_ID = 'jne'
export const DEFAULT_PAYMENT_ID = 'bca'

export function getShippingOption(shippingId) {
  return SHIPPING_OPTIONS.find((option) => option.id === String(shippingId || '')) || null
}

export function getCourier(courierId) {
  return SHIPPING_COURIERS.find((courier) => courier.id === String(courierId || '')) || null
}

export function getPaymentMethod(paymentId) {
  return PAYMENT_METHODS.find((method) => method.id === String(paymentId || '')) || null
}

export function getZoneForProvince(province) {
  const name = String(province || '').trim()
  if (!name) return null
  return SHIPPING_ZONES.find((zone) => zone.provinces.includes(name)) || null
}

/** Layanan tersedia untuk zona provinsi tertentu (semua layanan bila provinsi belum dipilih). */
export function getAvailableShippingOptions(province) {
  const zone = getZoneForProvince(province)
  if (!zone) return SHIPPING_OPTIONS
  return SHIPPING_OPTIONS.filter((option) => !option.zones || option.zones.includes(zone.id))
}

export function getShippingEta(option, zoneId, lang = 'id') {
  if (!option) return ''
  const map = lang === 'en' ? option.etaByZoneEn || option.etaByZone : option.etaByZone
  return map?.[zoneId] || option.eta
}

export function getShippingDays(option, zoneId) {
  if (!option) return 3
  return option.daysByZone?.[zoneId] || 4
}

export function packageKg(weightGrams) {
  const grams = Math.max(0, Number(weightGrams) || 0)
  return Math.max(1, Math.ceil(grams / 1000))
}

/**
 * Menghitung ongkos kirim.
 * @returns {{ok: boolean, error?: string, cost: number, baseCost: number, billableKg: number,
 *   zone: object|null, zoneId: string, option: object|null, courier: object|null, eta: string, days: number}}
 */
export function calculateShipping({
  subtotal = 0,
  province = '',
  weightGrams = 0,
  shippingId = 'reguler',
  courierId = DEFAULT_COURIER_ID,
  freeShippingThreshold = FREE_SHIPPING_THRESHOLD,
  lang = 'id',
} = {}) {
  const option = getShippingOption(shippingId)
  const courier = getCourier(courierId) || getCourier(DEFAULT_COURIER_ID)
  const zone = getZoneForProvince(province)
  if (!option) {
    return {
      ok: false,
      error: 'Pilih layanan pengiriman yang tersedia.',
      cost: 0,
      baseCost: 0,
      billableKg: 1,
      zone,
      zoneId: zone?.id || '',
      option: null,
      courier,
      eta: '',
      days: 3,
    }
  }
  if (!zone) {
    return {
      ok: false,
      error: 'Pilih provinsi tujuan untuk menghitung ongkos kirim.',
      cost: 0,
      baseCost: 0,
      billableKg: 1,
      zone: null,
      zoneId: '',
      option,
      courier,
      eta: getShippingEta(option, 'jabodetabek', lang),
      days: getShippingDays(option, 'jabodetabek'),
    }
  }
  if (option.zones && !option.zones.includes(zone.id)) {
    return {
      ok: false,
      error: `${option.label} hanya tersedia untuk area Jabodetabek. Pilih layanan lain untuk tujuan ${zone.label}.`,
      cost: 0,
      baseCost: 0,
      billableKg: 1,
      zone,
      zoneId: zone.id,
      option,
      courier,
      eta: getShippingEta(option, zone.id, lang),
      days: getShippingDays(option, zone.id),
    }
  }
  const rate = option.rates[zone.id] || option.rates.jabodetabek
  const kg = packageKg(weightGrams)
  const baseRaw = rate[0] + (kg - 1) * rate[1]
  const baseCost = Math.round((baseRaw * (courier?.multiplier ?? 1)) / 100) * 100
  const free = Boolean(option.freeEligible && subtotal >= freeShippingThreshold)
  return {
    ok: true,
    cost: free ? 0 : baseCost,
    baseCost,
    billableKg: kg,
    zone,
    zoneId: zone.id,
    option,
    courier,
    eta: getShippingEta(option, zone.id, lang),
    days: getShippingDays(option, zone.id),
  }
}

/** COD hanya untuk pesanan dengan total akhir (setelah diskon) di bawah batas. */
export function isCodEligible(total) {
  return Number(total) > 0 && Number(total) <= COD_MAX_TOTAL
}
