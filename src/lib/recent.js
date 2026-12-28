/* Riwayat "Baru saja Anda lihat" — disimpan di localStorage per pengguna/tamu. */

export const RECENT_BASE_KEY = 'kana.recent.v1'
const MAX_RECENT = 8

function keyFor(scope) {
  return `${RECENT_BASE_KEY}.${scope || 'guest'}`
}

export function readRecent(scope) {
  try {
    const raw = window.localStorage.getItem(keyFor(scope))
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string').slice(0, MAX_RECENT) : []
  } catch {
    return []
  }
}

/** Menyimpan produk terakhir dilihat dan mengembalikan daftar terbaru (termasuk produk saat ini). */
export function pushRecent(scope, productId) {
  if (!productId) return readRecent(scope)
  const current = readRecent(scope)
  const next = [productId, ...current.filter((id) => id !== productId)].slice(0, MAX_RECENT)
  try {
    window.localStorage.setItem(keyFor(scope), JSON.stringify(next))
  } catch {
    // Penyimpanan lokal diblokir — riwayat tetap berjalan di memori komponen.
  }
  return next
}
