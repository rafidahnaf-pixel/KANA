/* Penyimpanan lokal per pengguna untuk tas dan wishlist di peramban.
   Akun, katalog, pesanan, dan status pesanan dikelola backend KANA; data di sini
   hanya kenyamanan sisi klien dan tidak pernah dipercaya untuk total atau stok. */

export const CART_BASE_KEY = 'kana.cart.v1'
export const WISHLIST_BASE_KEY = 'kana.wishlist.v1'

const EMPTY = Object.freeze([])

function scopedKey(base, userId) {
  return `${base}.${userId}`
}

export function readScopedList(base, userId) {
  if (!userId) return EMPTY
  try {
    const raw = window.localStorage.getItem(scopedKey(base, userId))
    if (raw === null) return EMPTY
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : EMPTY
  } catch {
    return EMPTY
  }
}

export function writeScopedList(base, userId, list) {
  if (!userId) return
  try {
    window.localStorage.setItem(scopedKey(base, userId), JSON.stringify(Array.isArray(list) ? list : []))
  } catch {
    // Penyimpanan lokal diblokir atau penuh; state tetap berjalan di memori.
  }
}
