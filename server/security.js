import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

export const SESSION_COOKIE = 'kana_session'
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000

const KEY_LENGTH = 64

/** Hash kata sandi dengan scrypt + salt acak per akun. */
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(String(password), salt, KEY_LENGTH).toString('hex')
  return `scrypt$${salt}$${derived}`
}

/** Membandingkan kata sandi dengan hash tersimpan secara timing-safe. */
export function verifyPassword(password, stored) {
  const parts = typeof stored === 'string' ? stored.split('$') : []
  if (parts.length !== 3 || parts[0] !== 'scrypt' || !parts[1] || !parts[2]) return false
  const expected = Buffer.from(parts[2], 'hex')
  if (expected.length === 0) return false
  let actual
  try {
    actual = scryptSync(String(password), parts[1], expected.length)
  } catch {
    return false
  }
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

/** Token sesi mentah hanya dikirim ke peramban; server menyimpan hash SHA-256-nya. */
export function createSessionToken() {
  return randomBytes(32).toString('base64url')
}

export function hashToken(token) {
  return createHash('sha256').update(String(token)).digest('hex')
}

export function parseCookies(header) {
  const result = {}
  if (typeof header !== 'string' || !header) return result
  header.split(';').forEach((part) => {
    const index = part.indexOf('=')
    if (index < 1) return
    const key = part.slice(0, index).trim()
    const value = part.slice(index + 1).trim()
    if (!key) return
    try {
      result[key] = decodeURIComponent(value)
    } catch {
      result[key] = value
    }
  })
  return result
}

export function sessionCookie(token, { secure = false, maxAgeMs = SESSION_TTL_MS } = {}) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(maxAgeMs / 1000)}`,
  ]
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

export function clearSessionCookie({ secure = false } = {}) {
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0']
  if (secure) parts.push('Secure')
  return parts.join('; ')
}
