import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes, randomInt } from 'node:crypto'
import express from 'express'
import helmet from 'helmet'
import {
  MAX_PRODUCT_STOCK,
  cloneSeedCatalog,
  normalizeProductInput,
  sanitizeProduct,
} from '../src/data/catalog.js'
import { MAX_QTY_PER_ITEM } from '../src/data/products.js'
import { PROVINCES } from '../src/data/content.js'
import {
  DEFAULT_COURIER_ID,
  calculateShipping,
  getAvailableShippingOptions,
  getCourier,
  getPaymentMethod,
  getShippingOption,
  getZoneForProvince,
  isCodEligible,
} from '../src/data/shipping.js'
import { evaluatePromo, normalizePromoCode, promoLabel } from '../src/data/promos.js'
import { getDefaultSize, getProductSizeConfig, isSizeValid } from '../src/data/variants.js'
import { cartWeightGrams } from '../src/data/facets.js'
import {
  MAX_REVIEW_PHOTOS,
  buildAdminReport,
  deleteReview,
  generatePaymentCode,
  generateTrackingNumber,
  hasPurchasedProduct,
  listOutboxForUser,
  listReviewableProductIds,
  listReviewsForProduct,
  normalizeTrackingNumber,
  queueOrderCreatedMessages,
  queuePaymentPaidMessages,
  queueStatusMessages,
  recalculateProductRating,
  upsertReview,
  validateReviewInput,
} from './commerce.js'
import {
  clearSessionCookie,
  createSessionToken,
  hashToken,
  parseCookies,
  sessionCookie,
  SESSION_COOKIE,
  SESSION_TTL_MS,
  verifyPassword,
  hashPassword,
} from './security.js'
import {
  DEFAULT_STATUS_NOTES,
  NEXT_STATUSES,
  ORDER_STATUSES,
  PASSPORT_PATTERN,
  SIZE_RULES,
  STATUS_LABELS,
  attachWatcherCounts,
  clearAddress,
  countUnreadNotifications,
  createNotification,
  findPublicPassport,
  formatRupiah,
  generateOrderShareToken,
  getPublicGift,
  getPublicTracking,
  issuePassportsForOrder,
  listNotificationsForUser,
  listPassportsForUser,
  listWatchesForUser,
  markAllNotificationsRead,
  markNotificationRead,
  normalizePassportCode,
  normalizeSizes,
  notifyOrderStatusByAdmin,
  notifyPassportsIssued,
  notifyPassportsVoided,
  processProductChange,
  readAddress,
  readGiftWishlist,
  readSizes,
  removeWatch,
  saveGiftWishlist,
  upsertWatch,
  voidPassportsForOrder,
  writeAddress,
  writeSizes,
} from './features.js'
import {
  deleteProductRow,
  findUserByEmail,
  getOrderRow,
  getProduct,
  insertProduct,
  listAllOrders,
  listOrdersForUser,
  listProducts,
  publicUser,
  replaceCatalog,
  runInTransaction,
  serializeOrder,
  updateProductRow,
} from './db.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const USER_ID_PATTERN = /^[a-z0-9-]+$/

const SESSION_SECURE =
  process.env.KANA_COOKIE_SECURE === '1' || process.env.KANA_COOKIE_SECURE === 'true'

class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message)
    this.status = status
    this.extra = extra
  }
}

function fail(status, message, extra = {}) {
  throw new HttpError(status, message, extra)
}

function cleanText(value, max = 300) {
  if (typeof value !== 'string' && typeof value !== 'number') return ''
  return String(value).trim().slice(0, max)
}

function bodyObject(req) {
  return req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {}
}

function normalizeEmail(value) {
  return cleanText(value, 254).toLowerCase()
}

function phoneDigits(value) {
  return String(value || '').replace(/\D/g, '')
}

function addBusinessDaysInJakarta(now, days) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  const date = new Date(Date.UTC(Number(lookup.year), Number(lookup.month) - 1, Number(lookup.day)))
  let added = 0
  while (added < days) {
    date.setUTCDate(date.getUTCDate() + 1)
    const weekday = date.getUTCDay()
    if (weekday !== 0 && weekday !== 6) added += 1
  }
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

function jakartaDateCode(now) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${lookup.year}${lookup.month}${lookup.day}`
}

function generateOrderId(db, now) {
  const date = jakartaDateCode(now)
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const id = `KN-${date}-${randomInt(100000, 1000000)}`
    if (!getOrderRow(db, id)) return id
  }
  return `KN-${date}-${randomBytes(4).toString('hex').toUpperCase()}`
}

function publicCatalogProducts(db) {
  return listProducts(db, { includeDrafts: false })
}

function adminCatalogProducts(db) {
  return attachWatcherCounts(db, listProducts(db, { includeDrafts: true }))
}

function validateRegistration(db, input) {
  const source = input && typeof input === 'object' ? input : {}
  const name = cleanText(source.name, 200).replace(/\s+/g, ' ')
  const email = normalizeEmail(source.email)
  const phone = cleanText(source.phone, 40)
  const password = typeof source.password === 'string' ? source.password : ''
  const confirmPassword = typeof source.confirmPassword === 'string' ? source.confirmPassword : ''
  const errors = {}

  if (name.length < 3) errors.name = 'Nama lengkap minimal 3 karakter.'
  else if (name.length > 60) errors.name = 'Nama lengkap maksimal 60 karakter.'

  if (!email) errors.email = 'Email wajib diisi.'
  else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Masukkan alamat email yang valid, contoh: nama@email.com.'
  } else if (findUserByEmail(db, email)) {
    errors.email = 'Email ini sudah terdaftar. Silakan masuk dengan akun tersebut.'
  }

  if (phone) {
    const digits = phoneDigits(phone)
    if (digits.length < 9 || digits.length > 15) {
      errors.phone = 'Nomor telepon harus 9–15 digit angka.'
    }
  }

  if (!password) errors.password = 'Kata sandi wajib dibuat.'
  else if (password.length < 8) errors.password = 'Kata sandi minimal 8 karakter.'
  else if (password.length > 72) errors.password = 'Kata sandi maksimal 72 karakter.'
  else if (!/(?=.*[A-Za-z])(?=.*\d)/.test(password)) {
    errors.password = 'Kata sandi harus mengandung setidaknya satu huruf dan satu angka.'
  }

  if (!confirmPassword) errors.confirmPassword = 'Ulangi kata sandi Anda.'
  else if (confirmPassword !== password) errors.confirmPassword = 'Konfirmasi kata sandi belum sama.'

  return { errors, value: { name, email, phone, password } }
}

function validateCustomer(input, { requireEmail = true } = {}) {
  const source = input && typeof input === 'object' ? input : {}
  const errors = {}
  const fullName = cleanText(source.fullName, 120).replace(/\s+/g, ' ')
  const email = normalizeEmail(source.email)
  const phone = cleanText(source.phone, 40)
  const address = cleanText(source.address, 500)
  const city = cleanText(source.city, 100)
  const province = cleanText(source.province, 80)
  const postalCode = cleanText(source.postalCode, 10)
  const notes = cleanText(source.notes, 300)

  if (fullName.length < 3) errors.fullName = 'Nama lengkap minimal 3 karakter.'
  if (requireEmail && !EMAIL_PATTERN.test(email)) {
    errors.email = 'Masukkan alamat email yang valid, contoh: nama@email.com.'
  }
  const digits = phoneDigits(phone)
  if (digits.length < 9 || digits.length > 15) {
    errors.phone = 'Nomor telepon harus terdiri dari 9–15 digit angka.'
  }
  if (address.length < 10) {
    errors.address = 'Tulis alamat lengkap: nama jalan, nomor rumah, dan RT/RW.'
  }
  if (city.length < 2) errors.city = 'Nama kota atau kabupaten wajib diisi.'
  if (!PROVINCES.includes(province)) errors.province = 'Pilih provinsi pengiriman.'
  if (!/^\d{5}$/.test(postalCode)) errors.postalCode = 'Kode pos harus 5 digit angka.'

  if (Object.keys(errors).length > 0) {
    fail(422, 'Periksa kembali data pengiriman Anda.', { errors })
  }
  return { fullName, email, phone, address, city, province, postalCode, notes }
}

/** Validasi alamat pengiriman tersimpan (tanpa email & catatan kurir). */
function validateSavedAddress(input) {
  const value = validateCustomer({ ...(input && typeof input === 'object' ? input : {}), email: 'saved@kana.id' }, { requireEmail: false })
  return {
    fullName: value.fullName,
    phone: value.phone,
    address: value.address,
    city: value.city,
    province: value.province,
    postalCode: value.postalCode,
  }
}

function parseOrderLines(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    fail(422, 'Tas belanja kosong. Tambahkan produk sebelum membuat pesanan.')
  }
  if (rawItems.length > 50) fail(422, 'Jumlah baris pesanan melebihi batas yang didukung.')
  return rawItems.map((raw) => {
    const item = raw && typeof raw === 'object' ? raw : {}
    const productId = cleanText(item.productId, 100)
    const color = cleanText(item.color, 80)
    const size = cleanText(item.size, 30)
    const qty = Number(item.qty)
    if (!productId || !color) {
      fail(422, 'Ada item tas yang tidak lengkap. Muat ulang halaman lalu coba lagi.')
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY_PER_ITEM) {
      fail(422, `Jumlah setiap produk harus 1–${MAX_QTY_PER_ITEM} unit.`)
    }
    return { productId, color, size, qty }
  })
}

function insertEvent(db, orderId, { status, note, actorId, actorName, actorRole, createdAt }) {
  db.prepare(
    `INSERT INTO order_events (order_id, status, note, actor_id, actor_name, actor_role, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(orderId, status, note, actorId || null, actorName, actorRole, createdAt)
}

function aggregateItems(items) {
  const totals = new Map()
  items.forEach((item) => {
    const id = item.id ?? item.productId
    totals.set(id, (totals.get(id) || 0) + (Number(item.qty) || 0))
  })
  return totals
}

function restockOrder(db, orderRow) {
  let items = []
  try {
    items = JSON.parse(orderRow.items_json)
  } catch {
    items = []
  }
  aggregateItems(items).forEach((qty, productId) => {
    const product = getProduct(db, productId)
    if (!product) return
    const previous = { ...product }
    product.stock = Math.min(MAX_PRODUCT_STOCK, Math.max(0, product.stock) + qty)
    updateProductRow(db, product)
    // Pembeli yang menunggu restock langsung mendapat notifikasi di dalam transaksi yang sama.
    processProductChange(db, previous, product)
  })
}

function getAdminOrder(db, id) {
  const row = db
    .prepare(
      `SELECT o.*, u.name AS account_name, u.email AS account_email
       FROM orders o JOIN users u ON u.id = o.user_id
       WHERE o.id = ?`,
    )
    .get(String(id))
  return row ? serializeOrder(db, row, { includeAccount: true }) : null
}

function createFailureLimiter({ windowMs = 10 * 60 * 1000, max = 8 } = {}) {
  const attempts = new Map()
  function prune(now) {
    attempts.forEach((entry, key) => {
      if (entry.resetAt <= now) attempts.delete(key)
    })
  }
  return {
    isBlocked(key, now = Date.now()) {
      prune(now)
      const entry = attempts.get(key)
      return Boolean(entry && entry.count >= max && entry.resetAt > now)
    },
    fail(key, now = Date.now()) {
      prune(now)
      const entry = attempts.get(key)
      if (!entry || entry.resetAt <= now) attempts.set(key, { count: 1, resetAt: now + windowMs })
      else entry.count += 1
    },
    reset(key) {
      attempts.delete(key)
    },
  }
}

export function createApp({ db, distDir = path.join(HERE, '..', 'dist') } = {}) {
  if (!db) throw new Error('createApp membutuhkan koneksi database.')

  const app = express()
  const loginLimiter = createFailureLimiter({ max: 8, windowMs: 10 * 60 * 1000 })
  const registerLimiter = createFailureLimiter({ max: 20, windowMs: 10 * 60 * 1000 })

  app.disable('x-powered-by')
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          'default-src': ["'self'"],
          'script-src': ["'self'"],
          'style-src': ["'self'", "'unsafe-inline'"],
          'img-src': ["'self'", 'data:', 'blob:'],
          // Font @fontsource dapat di-inline Vite sebagai data URL saat build produksi.
          'font-src': ["'self'", 'data:'],
          'connect-src': ["'self'"],
          'object-src': ["'none'"],
          'base-uri': ["'self'"],
          'form-action': ["'self'"],
          'frame-ancestors': ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      strictTransportSecurity: process.env.KANA_HSTS === '1' ? undefined : false,
    }),
  )
  // Ulasan pembeli dapat menyertakan hingga 3 foto (dikompresi di peramban) sebagai data URL.
  app.use('/api/reviews', express.json({ limit: '3mb' }))
  app.use(express.json({ limit: '256kb' }))

  // Semua respons API bersifat dinamis dan tidak boleh di-cache peramban/proksi.
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    next()
  })

  /* ── Sesi ────────────────────────────────────────────────── */
  app.use((req, _res, next) => {
    const cookies = parseCookies(req.headers.cookie)
    const token = cookies[SESSION_COOKIE]
    if (!token) return next()
    const tokenHash = hashToken(token)
    const row = db
      .prepare(
        `SELECT u.*, s.expires_at
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?`,
      )
      .get(tokenHash)
    if (!row) return next()
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash)
      return next()
    }
    req.user = publicUser(row)
    req.sessionTokenHash = tokenHash
    return next()
  })

  function issueSession(res, userId) {
    const token = createSessionToken()
    const now = new Date()
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS)
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now.toISOString())
    db.prepare(
      'INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
    ).run(hashToken(token), userId, now.toISOString(), expiresAt.toISOString())
    res.setHeader('Set-Cookie', sessionCookie(token, { secure: SESSION_SECURE, maxAgeMs: SESSION_TTL_MS }))
  }

  function requireAuth(req, _res, next) {
    if (!req.user) return next(new HttpError(401, 'Silakan masuk terlebih dahulu.'))
    return next()
  }

  function requireRole(role) {
    return (req, _res, next) => {
      if (!req.user) return next(new HttpError(401, 'Silakan masuk terlebih dahulu.'))
      if (req.user.role !== role) {
        return next(
          new HttpError(
            403,
            role === 'admin'
              ? 'Akses ditolak. Fitur ini khusus akun Admin.'
              : 'Akses ditolak. Fitur ini khusus akun User.',
          ),
        )
      }
      return next()
    }
  }

  /* ── Kesehatan ───────────────────────────────────────────── */
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'kana-api' })
  })

  /* ── Autentikasi ─────────────────────────────────────────── */
  app.get('/api/auth/me', (req, res) => {
    res.json({ user: req.user || null })
  })

  app.post('/api/auth/login', (req, res) => {
    const key = req.ip || 'local'
    if (loginLimiter.isBlocked(key)) {
      fail(429, 'Terlalu banyak percobaan masuk yang gagal. Tunggu beberapa menit lalu coba lagi.')
    }
    const body = bodyObject(req)
    const email = normalizeEmail(body.email)
    const password = typeof body.password === 'string' ? body.password : ''
    if (!email || !password) fail(422, 'Email dan kata sandi wajib diisi.')

    const record = findUserByEmail(db, email)
    if (!record || !verifyPassword(password, record.password_hash)) {
      loginLimiter.fail(key)
      fail(401, 'Email atau kata sandi tidak sesuai. Periksa kembali, lalu coba lagi.')
    }
    loginLimiter.reset(key)
    issueSession(res, record.id)
    res.json({ user: publicUser(record) })
  })

  app.post('/api/auth/register', (req, res) => {
    const key = req.ip || 'local'
    if (registerLimiter.isBlocked(key)) {
      fail(429, 'Terlalu banyak percobaan pendaftaran. Tunggu beberapa menit lalu coba lagi.')
    }
    const { errors, value } = validateRegistration(db, bodyObject(req))
    if (Object.keys(errors).length > 0) {
      registerLimiter.fail(key)
      fail(422, 'Periksa kembali data pendaftaran Anda.', { errors })
    }
    let id
    do {
      id = `u-${Date.now().toString(36)}-${randomBytes(4).toString('hex')}`
    } while (db.prepare('SELECT id FROM users WHERE id = ?').get(id) || !USER_ID_PATTERN.test(id))

    try {
      db.prepare(
        `INSERT INTO users (id, name, email, phone, role, password_hash, created_at)
         VALUES (?, ?, ?, ?, 'user', ?, ?)`,
      ).run(
        id,
        value.name,
        value.email,
        value.phone,
        hashPassword(value.password),
        new Date().toISOString(),
      )
    } catch {
      fail(409, 'Email ini sudah terdaftar. Silakan masuk dengan akun tersebut.', {
        errors: { email: 'Email ini sudah terdaftar. Silakan masuk dengan akun tersebut.' },
      })
    }
    const record = db.prepare('SELECT * FROM users WHERE id = ?').get(id)
    issueSession(res, id)
    res.status(201).json({ user: publicUser(record) })
  })

  app.post('/api/auth/logout', (req, res) => {
    if (req.sessionTokenHash) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.sessionTokenHash)
    }
    res.setHeader('Set-Cookie', clearSessionCookie({ secure: SESSION_SECURE }))
    res.json({ ok: true })
  })

  /* ── Katalog publik ──────────────────────────────────────── */
  app.get('/api/products', (req, res) => {
    let products
    if (req.query.scope === 'all') {
      if (!req.user) fail(401, 'Silakan masuk sebagai Admin untuk melihat seluruh katalog.')
      if (req.user.role !== 'admin') fail(403, 'Akses ditolak. Katalog lengkap khusus akun Admin.')
      products = adminCatalogProducts(db)
    } else {
      products = publicCatalogProducts(db)
    }
    res.json({ products })
  })

  /* ── Katalog admin ───────────────────────────────────────── */
  app.post('/api/admin/products', requireRole('admin'), (req, res) => {
    const all = adminCatalogProducts(db)
    const result = normalizeProductInput(bodyObject(req), all, null)
    if (!result.ok) fail(422, 'Periksa kembali isian produk.', { errors: result.errors })
    runInTransaction(db, () => {
      insertProduct(db, result.product)
      processProductChange(db, null, result.product)
    })
    res.status(201).json({ product: result.product, watchers: { stock: 0, price: 0 } })
  })

  app.put('/api/admin/products/:id', requireRole('admin'), (req, res) => {
    const id = String(req.params.id || '')
    const existing = getProduct(db, id)
    if (!existing) fail(404, 'Produk yang ingin diubah tidak ditemukan. Mungkin sudah dihapus.')
    const all = adminCatalogProducts(db)
    const result = normalizeProductInput(bodyObject(req), all, id)
    if (!result.ok) fail(422, 'Periksa kembali isian produk.', { errors: result.errors })
    const updated = runInTransaction(db, () => {
      if (!updateProductRow(db, result.product)) {
        fail(404, 'Produk yang ingin diubah tidak ditemukan. Mungkin sudah dihapus.')
      }
      // Restock (0 → tersedia) atau penurunan harga memicu notifikasi ke pemantau.
      processProductChange(db, existing, result.product)
      return result.product
    })
    // Hitung ulang setelah perubahan agar penghitung pemantau mencerminkan notifikasi yang baru dikirim.
    const watchers = attachWatcherCounts(db, [updated])[0]?.watchers || { stock: 0, price: 0 }
    res.json({ product: updated, watchers })
  })

  app.delete('/api/admin/products/:id', requireRole('admin'), (req, res) => {
    const existing = getProduct(db, req.params.id)
    if (!existing) fail(404, 'Produk sudah tidak tersedia di katalog.')
    deleteProductRow(db, req.params.id)
    res.json({ product: existing, watchers: { stock: 0, price: 0 } })
  })

  app.post('/api/admin/products/restore', requireRole('admin'), (req, res) => {
    const body = bodyObject(req)
    const product = sanitizeProduct(body.product)
    if (!product) fail(422, 'Data produk tidak valid untuk dikembalikan ke katalog.')
    const all = adminCatalogProducts(db)
    if (all.some((item) => item.id === product.id || item.slug === product.slug)) {
      fail(409, `${product.name} sudah ada kembali di katalog.`)
    }
    runInTransaction(db, () => {
      insertProduct(db, product)
      processProductChange(db, null, product)
    })
    res.status(201).json({ product, watchers: { stock: 0, price: 0 } })
  })

  app.post('/api/admin/catalog/reset', requireRole('admin'), (_req, res) => {
    const before = new Map(adminCatalogProducts(db).map((item) => [item.id, { ...item }]))
    replaceCatalog(db, cloneSeedCatalog())
    // Bandingkan katalog sebelum & sesudah reset agar pemantau stok/harga tetap mendapat kabar.
    listProducts(db, { includeDrafts: true }).forEach((product) => {
      processProductChange(db, before.get(product.id) || null, product)
    })
    res.json({ products: adminCatalogProducts(db) })
  })

  /* ── Pesanan user ────────────────────────────────────────── */
  app.post('/api/orders', requireRole('user'), (req, res) => {
    const body = bodyObject(req)
    const customer = validateCustomer(body.customer)
    const shippingId = cleanText(body.shippingId, 40) || 'reguler'
    const courierId = cleanText(body.courier, 40) || DEFAULT_COURIER_ID
    const paymentId = cleanText(body.paymentId, 40)
    const shippingOption = getShippingOption(shippingId)
    if (!shippingOption) fail(422, 'Pilih metode pengiriman yang tersedia.')
    const courier = getCourier(courierId)
    if (!courier) fail(422, 'Pilih kurir pengiriman yang tersedia.')
    const zone = getZoneForProvince(customer.province)
    if (!zone) fail(422, 'Provinsi tujuan belum didukung kalkulator ongkos kirim.')
    if (shippingOption.zones && !shippingOption.zones.includes(zone.id)) {
      fail(
        422,
        `${shippingOption.label} hanya tersedia untuk area Jabodetabek. Pilih layanan lain untuk tujuan ${zone.label}.`,
        { code: 'SHIPPING_UNAVAILABLE' },
      )
    }
    const payment = getPaymentMethod(paymentId)
    if (!payment) fail(422, 'Pilih metode pembayaran yang tersedia.')
    const promoRaw = normalizePromoCode(body.promoCode)
    if (promoRaw.length > 30) fail(422, 'Kode promo terlalu panjang.')
    const isGift = Boolean(body.isGift)
    const giftNote = isGift ? cleanText(body.giftNote, 160) : ''
    const rawLines = parseOrderLines(body.items)
    const now = new Date()
    const createdAt = now.toISOString()

    const order = runInTransaction(db, () => {
      const products = new Map()
      const requested = new Map()
      const items = []

      rawLines.forEach((line) => {
        let product = products.get(line.productId)
        if (!product) {
          product = getProduct(db, line.productId)
          if (product) products.set(line.productId, product)
        }
        if (!product || product.status !== 'active') {
          fail(409, 'Ada produk di tas yang sudah tidak tersedia di katalog. Hapus produk tersebut lalu coba lagi.')
        }
        if (!product.colors.some((color) => color.name === line.color)) {
          fail(409, `Pilihan warna untuk ${product.name} sudah tidak tersedia. Perbarui tas Anda.`)
        }
        const sizeConfig = getProductSizeConfig(product)
        let size = line.size
        if (sizeConfig.options.length > 0) {
          if (!size) size = getDefaultSize(product)
          if (!isSizeValid(product, size)) {
            fail(
              409,
              `Pilihan ukuran untuk ${product.name} tidak tersedia. Pilih ${sizeConfig.label.toLowerCase()} yang tersedia di halaman produk.`,
              { code: 'INVALID_SIZE', productId: product.id },
            )
          }
        } else if (size) {
          size = ''
        }
        requested.set(product.id, (requested.get(product.id) || 0) + line.qty)
        items.push({
          id: product.id,
          name: product.name,
          category: product.category,
          color: line.color,
          size,
          qty: line.qty,
          price: product.price,
          image: product.images[0],
        })
      })

      requested.forEach((totalQty, productId) => {
        const product = products.get(productId)
        if (product.stock < totalQty) {
          fail(
            409,
            product.stock <= 0
              ? `Stok ${product.name} sudah habis. Hapus produk tersebut dari tas untuk melanjutkan.`
              : `Stok ${product.name} tidak mencukupi. Tersisa ${product.stock} unit, sedangkan jumlah di tas ${totalQty} unit.`,
            { code: 'INSUFFICIENT_STOCK', productId },
          )
        }
      })

      const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0)
      const weightGrams = cartWeightGrams(
        [...requested.entries()].map(([productId, qty]) => ({ product: products.get(productId), qty })),
      )
      const shippingCalc = calculateShipping({
        subtotal,
        province: customer.province,
        weightGrams,
        shippingId: shippingOption.id,
        courierId: courier.id,
      })
      if (!shippingCalc.ok) {
        fail(422, shippingCalc.error || 'Ongkos kirim belum dapat dihitung.', { code: 'SHIPPING_UNAVAILABLE' })
      }
      const shippingCost = shippingCalc.cost

      // Promo selalu dinilai ulang di server terhadap subtotal & ongkir resmi.
      let promo = null
      let discount = 0
      let shippingDiscount = 0
      if (promoRaw) {
        const evaluation = evaluatePromo({ code: promoRaw, subtotal, shippingCost, now })
        if (!evaluation.ok) {
          fail(422, evaluation.error || 'Kode promo tidak dapat digunakan.', {
            code: 'PROMO_INVALID',
            field: 'promoCode',
          })
        }
        promo = evaluation.promo
        discount = evaluation.discount
        shippingDiscount = evaluation.shippingDiscount
      }

      const total = Math.max(0, subtotal - discount + shippingCost - shippingDiscount)
      if (payment.cod && !isCodEligible(total)) {
        fail(
          422,
          'Bayar di Tempat (COD) hanya tersedia untuk total pesanan hingga Rp5.000.000. Pilih metode pembayaran lain.',
          { code: 'COD_UNAVAILABLE', field: 'paymentId' },
        )
      }

      const itemCount = items.reduce((sum, item) => sum + item.qty, 0)
      const id = generateOrderId(db, now)
      const paymentCode = generatePaymentCode(db, payment.id, id)
      const paymentStatus = payment.cod ? 'cod' : 'pending'
      const estimatedDelivery = addBusinessDaysInJakarta(now, shippingCalc.days)

      db.prepare(
        `INSERT INTO orders (
           id, user_id, status, customer_json, items_json, subtotal, shipping_cost, total,
           item_count, shipping_id, shipping_label, shipping_eta, payment_id, payment_label,
           is_gift, gift_note, estimated_delivery, created_at, updated_at,
           promo_code, promo_label, discount, shipping_discount, payment_status, payment_code,
           courier, courier_label, shipping_zone, weight_grams
         ) VALUES (?, ?, 'processing', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        id,
        req.user.id,
        JSON.stringify(customer),
        JSON.stringify(items),
        subtotal,
        shippingCost,
        total,
        itemCount,
        shippingOption.id,
        shippingOption.label,
        shippingCalc.eta,
        payment.id,
        payment.label,
        isGift ? 1 : 0,
        giftNote,
        estimatedDelivery,
        createdAt,
        createdAt,
        promo?.code || '',
        promo ? promoLabel(promo) : '',
        discount,
        shippingDiscount,
        paymentStatus,
        paymentCode,
        courier.id,
        courier.label,
        zone.id,
        weightGrams,
      )

      insertEvent(db, id, {
        status: 'processing',
        note: DEFAULT_STATUS_NOTES.processing,
        actorId: req.user.id,
        actorName: req.user.name,
        actorRole: 'user',
        createdAt,
      })

      requested.forEach((totalQty, productId) => {
        const product = products.get(productId)
        product.stock = Math.max(0, product.stock - totalQty)
        if (!updateProductRow(db, product)) {
          fail(409, `Stok ${product.name} berubah saat pesanan diproses. Coba lagi.`)
        }
      })

      // Setiap unit yang dibeli mendapat paspor produk acak (garansi & keaslian digital).
      const passportCount = issuePassportsForOrder(db, id, req.user.id, items, createdAt)
      if (passportCount > 0) {
        notifyPassportsIssued(db, {
          userId: req.user.id,
          orderId: id,
          count: passportCount,
          createdAt,
        })
      }

      const created = getOrderRow(db, id)
      // Notifikasi Email & WhatsApp (simulasi, tercatat di kotak keluar akun pembeli).
      queueOrderCreatedMessages(db, {
        userId: req.user.id,
        customer,
        orderRow: created,
        createdAt,
      })
      return created
    })

    res.status(201).json({ order: serializeOrder(db, order, { includeShare: true }) })
  })

  app.get('/api/orders', requireRole('user'), (req, res) => {
    const orders = listOrdersForUser(db, req.user.id).map((row) =>
      serializeOrder(db, row, { includeShare: true }),
    )
    res.json({ orders })
  })

  // Tautan lacak publik: aktif/nonaktif dan buat ulang token (tidak dapat ditebak).
  app.put('/api/orders/:id/share', requireRole('user'), (req, res) => {
    const orderId = String(req.params.id || '')
    const body = bodyObject(req)
    const enabled = Boolean(body.enabled)
    const regenerate = Boolean(body.regenerate)
    const existing = getOrderRow(db, orderId)
    if (!existing || existing.user_id !== req.user.id) {
      fail(404, 'Pesanan tidak ditemukan di akun Anda.')
    }
    let token = null
    if (enabled) {
      token =
        existing.share_enabled && existing.share_token && !regenerate
          ? existing.share_token
          : generateOrderShareToken(db)
    }
    db.prepare('UPDATE orders SET share_enabled = ?, share_token = ? WHERE id = ?').run(
      enabled ? 1 : 0,
      token,
      orderId,
    )
    const updated = getOrderRow(db, orderId)
    res.json({ order: serializeOrder(db, updated, { includeShare: true }) })
  })

  app.post('/api/orders/:id/cancel', requireRole('user'), (req, res) => {
    const orderId = String(req.params.id || '')
    const existing = getOrderRow(db, orderId)
    if (!existing || existing.user_id !== req.user.id) {
      fail(404, 'Pesanan tidak ditemukan di akun Anda.')
    }

    const updated = runInTransaction(db, () => {
      const row = getOrderRow(db, orderId)
      if (!row || row.user_id !== req.user.id) fail(404, 'Pesanan tidak ditemukan di akun Anda.')
      if (row.status !== 'processing') {
        fail(
          409,
          `Pesanan hanya dapat dibatalkan saat berstatus Diproses. Status saat ini: ${STATUS_LABELS[row.status] || row.status}.`,
        )
      }
      restockOrder(db, row)
      const updatedAt = new Date().toISOString()
      db.prepare("UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ?").run(
        updatedAt,
        orderId,
      )
      insertEvent(db, orderId, {
        status: 'cancelled',
        note: 'Pesanan dibatalkan oleh pembeli; stok produk dikembalikan.',
        actorId: req.user.id,
        actorName: req.user.name,
        actorRole: 'user',
        createdAt: updatedAt,
      })
      const voided = voidPassportsForOrder(db, orderId, 'Pesanan dibatalkan oleh pembeli.')
      notifyPassportsVoided(db, {
        userId: req.user.id,
        orderId,
        count: voided,
        createdAt: updatedAt,
      })
      const cancelledRow = getOrderRow(db, orderId)
      queueStatusMessages(db, {
        userId: req.user.id,
        orderRow: cancelledRow,
        status: 'cancelled',
        note: 'Dibatalkan oleh pembeli.',
        createdAt: updatedAt,
      })
      return cancelledRow
    })

    res.json({ order: serializeOrder(db, updated, { includeShare: true }) })
  })

  /* ── Pesanan admin ───────────────────────────────────────── */
  app.get('/api/admin/orders', requireRole('admin'), (_req, res) => {
    const orders = listAllOrders(db).map((row) =>
      serializeOrder(db, row, { includeAccount: true }),
    )
    const summary = {
      total: orders.length,
      processing: 0,
      packed: 0,
      shipped: 0,
      completed: 0,
      cancelled: 0,
    }
    orders.forEach((order) => {
      if (summary[order.status] !== undefined) summary[order.status] += 1
    })
    res.json({ orders, summary })
  })

  app.get('/api/admin/orders/:id', requireRole('admin'), (req, res) => {
    const order = getAdminOrder(db, req.params.id)
    if (!order) fail(404, 'Pesanan tidak ditemukan.')
    res.json({ order })
  })

  app.patch('/api/admin/orders/:id/status', requireRole('admin'), (req, res) => {
    const orderId = String(req.params.id || '')
    const body = bodyObject(req)
    const target = cleanText(body.status, 30)
    if (!ORDER_STATUSES.includes(target)) fail(422, 'Status pesanan tidak dikenal.')
    const note = cleanText(body.note, 240)

    const updated = runInTransaction(db, () => {
      const row = getOrderRow(db, orderId)
      if (!row) fail(404, 'Pesanan tidak ditemukan.')
      const current = row.status
      if (current === target) {
        fail(409, `Pesanan sudah berstatus ${STATUS_LABELS[target]}.`)
      }
      if (!NEXT_STATUSES[current]?.includes(target)) {
        fail(
          409,
          `Status tidak dapat diubah dari ${STATUS_LABELS[current] || current} ke ${STATUS_LABELS[target] || target}. Ikuti alur pemrosesan pesanan.`,
        )
      }

      if (target === 'cancelled') restockOrder(db, row)
      const updatedAt = new Date().toISOString()

      // Nomor resi dibuat otomatis saat pesanan dikirim; Admin boleh menimpa dengan resi kurir nyata.
      let trackingNumber = row.tracking_number || ''
      if (target === 'shipped') {
        const provided = cleanText(body.trackingNumber, 40)
        if (provided) {
          trackingNumber = normalizeTrackingNumber(provided)
          if (!trackingNumber) {
            fail(422, 'Nomor resi hanya boleh berisi huruf, angka, dan tanda hubung (6–30 karakter).')
          }
        } else if (!trackingNumber) {
          trackingNumber = generateTrackingNumber(db, row.courier || 'jne', orderId)
        }
        db.prepare(
          `UPDATE orders SET status = ?, updated_at = ?, tracking_number = ?, shipped_at = COALESCE(shipped_at, ?) WHERE id = ?`,
        ).run(target, updatedAt, trackingNumber, updatedAt, orderId)
      } else {
        db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(
          target,
          updatedAt,
          orderId,
        )
      }

      const defaultNote =
        target === 'shipped'
          ? `${DEFAULT_STATUS_NOTES.shipped} Nomor resi: ${trackingNumber}.`
          : DEFAULT_STATUS_NOTES[target]
      insertEvent(db, orderId, {
        status: target,
        note: note || defaultNote,
        actorId: req.user.id,
        actorName: req.user.name,
        actorRole: 'admin',
        createdAt: updatedAt,
      })
      const voided =
        target === 'cancelled'
          ? voidPassportsForOrder(db, orderId, note || 'Pesanan dibatalkan oleh Admin.')
          : 0
      // Pembeli menerima notifikasi in-app untuk setiap perubahan status oleh Admin.
      notifyOrderStatusByAdmin(db, {
        userId: row.user_id,
        orderId,
        status: target,
        note: note || defaultNote,
        voidedPassports: voided,
        createdAt: updatedAt,
      })

      // Email & WhatsApp simulasi mengikuti perubahan status.
      const refreshedRow = getOrderRow(db, orderId)
      queueStatusMessages(db, {
        userId: row.user_id,
        orderRow: refreshedRow,
        status: target,
        note,
        createdAt: updatedAt,
      })
      return getAdminOrder(db, orderId)
    })

    res.json({ order: updated })
  })

  // Konfirmasi pembayaran (simulasi): Admin menandai pesanan sudah dibayar / belum dibayar.
  app.patch('/api/admin/orders/:id/payment', requireRole('admin'), (req, res) => {
    const orderId = String(req.params.id || '')
    const body = bodyObject(req)
    const paid = Boolean(body.paid)
    const updated = runInTransaction(db, () => {
      const row = getOrderRow(db, orderId)
      if (!row) fail(404, 'Pesanan tidak ditemukan.')
      if (row.payment_id === 'cod') {
        fail(409, 'Pesanan COD dibayar tunai saat paket diterima, bukan melalui konfirmasi pembayaran.')
      }
      if (row.status === 'cancelled' && paid) {
        fail(409, 'Pesanan yang dibatalkan tidak dapat ditandai sudah dibayar.')
      }
      if (Boolean(row.payment_status === 'paid') === paid) {
        fail(409, paid ? 'Pembayaran pesanan ini sudah lunas.' : 'Pembayaran pesanan ini belum ditandai lunas.')
      }
      const updatedAt = new Date().toISOString()
      db.prepare('UPDATE orders SET payment_status = ?, paid_at = ?, updated_at = ? WHERE id = ?').run(
        paid ? 'paid' : 'pending',
        paid ? updatedAt : null,
        updatedAt,
        orderId,
      )
      insertEvent(db, orderId, {
        status: row.status,
        note: paid
          ? `Pembayaran ${row.payment_label} dikonfirmasi lunas (simulasi).`
          : 'Status pembayaran dikembalikan ke menunggu pembayaran.',
        actorId: req.user.id,
        actorName: req.user.name,
        actorRole: 'admin',
        createdAt: updatedAt,
      })
      if (paid) {
        createNotification(db, {
          userId: row.user_id,
          kind: 'order_status',
          title: `Pembayaran pesanan ${orderId} diterima`,
          message: `Pembayaran sebesar ${formatRupiah(row.total)} via ${row.payment_label} telah dikonfirmasi. Pesanan segera dikemas.`,
          link: '/akun?bagian=pesanan',
          meta: { orderId, status: row.status, paymentStatus: 'paid' },
          createdAt: updatedAt,
        })
        queuePaymentPaidMessages(db, {
          userId: row.user_id,
          orderRow: getOrderRow(db, orderId),
          createdAt: updatedAt,
        })
      }
      return getAdminOrder(db, orderId)
    })
    res.json({ order: updated })
  })

  /* ── Laporan penjualan Admin ─────────────────────────────── */
  app.get('/api/admin/reports', requireRole('admin'), (req, res) => {
    const days = Number.parseInt(req.query.days, 10)
    res.json(buildAdminReport(db, { days }))
  })

  /* ── Ulasan pembeli ──────────────────────────────────────── */
  app.get('/api/products/:id/reviews', (req, res) => {
    const productId = cleanText(req.params.id, 100)
    const product = getProduct(db, productId)
    if (!product || product.status !== 'active') {
      fail(404, 'Produk tidak ditemukan di katalog.')
    }
    const payload = listReviewsForProduct(db, productId, req.user?.id || null)
    const signedInUser = req.user?.role === 'user'
    res.json({
      ...payload,
      canReview: signedInUser,
      hasPurchased: signedInUser ? hasPurchasedProduct(db, req.user.id, productId) : false,
      reviewedProductIds: signedInUser ? [...listReviewableProductIds(db, req.user.id)] : [],
    })
  })

  app.post('/api/reviews', requireRole('user'), (req, res) => {
    const body = bodyObject(req)
    const productId = cleanText(body.productId, 100)
    const product = getProduct(db, productId)
    if (!product || product.status !== 'active') {
      fail(404, 'Produk tidak ditemukan di katalog.')
    }
    const { errors, value } = validateReviewInput(body)
    if (Object.keys(errors).length > 0) {
      fail(422, 'Periksa kembali ulasan Anda.', { errors })
    }
    if (Array.isArray(body.photos) && body.photos.length > MAX_REVIEW_PHOTOS) {
      fail(422, 'Terlalu banyak foto ulasan.', { errors: { photos: `Maksimal ${MAX_REVIEW_PHOTOS} foto.` } })
    }
    const verified = hasPurchasedProduct(db, req.user.id, productId)
    const saved = runInTransaction(db, () => {
      const result = upsertReview(db, {
        productId,
        userId: req.user.id,
        input: value,
        verified,
      })
      recalculateProductRating(db, productId)
      return result
    })
    const payload = listReviewsForProduct(db, productId, req.user.id)
    const updatedProduct = getProduct(db, productId)
    res.status(saved.created ? 201 : 200).json({
      ...payload,
      reviewId: saved.id,
      created: saved.created,
      verified,
      product: updatedProduct,
      canReview: true,
      hasPurchased: verified,
      reviewedProductIds: [...listReviewableProductIds(db, req.user.id)],
    })
  })

  app.delete('/api/reviews/:productId', requireRole('user'), (req, res) => {
    const productId = cleanText(req.params.productId, 100)
    const product = getProduct(db, productId)
    if (!product) fail(404, 'Produk tidak ditemukan di katalog.')
    const removed = runInTransaction(db, () => {
      const deleted = deleteReview(db, productId, req.user.id)
      if (deleted) recalculateProductRating(db, productId)
      return deleted
    })
    if (!removed) fail(404, 'Anda belum menulis ulasan untuk produk ini.')
    res.json({
      ...listReviewsForProduct(db, productId, req.user.id),
      deleted: true,
      product: getProduct(db, productId),
      canReview: true,
      hasPurchased: hasPurchasedProduct(db, req.user.id, productId),
      reviewedProductIds: [...listReviewableProductIds(db, req.user.id)],
    })
  })

  /* ── Kotak keluar Email & WhatsApp (simulasi) ────────────── */
  app.get('/api/outbox', requireAuth, (req, res) => {
    res.json({ messages: listOutboxForUser(db, req.user.id, 40), simulated: true })
  })

  /* ── Notifikasi in-app ───────────────────────────────────── */
  app.get('/api/notifications', requireAuth, (req, res) => {
    res.json(listNotificationsForUser(db, req.user.id))
  })

  app.post('/api/notifications/read-all', requireAuth, (req, res) => {
    markAllNotificationsRead(db, req.user.id)
    res.json({ ok: true, unread: 0 })
  })

  app.post('/api/notifications/:id/read', requireAuth, (req, res) => {
    const id = Number.parseInt(req.params.id, 10)
    if (!Number.isInteger(id) || id < 1) fail(404, 'Notifikasi tidak ditemukan.')
    const notification = markNotificationRead(db, req.user.id, id)
    if (!notification) fail(404, 'Notifikasi tidak ditemukan.')
    res.json({ notification, unread: countUnreadNotifications(db, req.user.id) })
  })

  /* ── Daftar tunggu restock & pantau harga ────────────────── */
  app.get('/api/watches', requireRole('user'), (req, res) => {
    res.json({ watches: listWatchesForUser(db, req.user.id) })
  })

  app.put('/api/watches', requireRole('user'), (req, res) => {
    const body = bodyObject(req)
    const productId = cleanText(body.productId, 100)
    const kind = cleanText(body.kind, 20)
    if (kind !== 'stock' && kind !== 'price') fail(422, 'Jenis pantauan tidak dikenal.')
    const product = getProduct(db, productId)
    if (!product || product.status !== 'active') {
      fail(404, 'Produk tidak ditemukan atau sudah tidak tayang di katalog.')
    }
    if (kind === 'stock' && product.stock > 0) {
      fail(409, 'Stok produk ini masih tersedia. Daftar tunggu hanya untuk produk yang sedang habis.')
    }
    let targetPrice = null
    if (kind === 'price') {
      const raw = Number(body.targetPrice)
      targetPrice = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : product.price
      // Pantauan harga selalu dimulai dari harga saat ini atau lebih rendah.
      targetPrice = Math.max(1, Math.min(targetPrice, product.price))
    }
    const watch = upsertWatch(db, {
      userId: req.user.id,
      productId: product.id,
      kind,
      targetPrice,
    })
    res.json({ watch, watches: listWatchesForUser(db, req.user.id) })
  })

  app.delete('/api/watches', requireRole('user'), (req, res) => {
    const body = bodyObject(req)
    const productId = cleanText(body.productId ?? req.query.productId, 100)
    const kind = cleanText(body.kind ?? req.query.kind, 20)
    if (!productId || (kind !== 'stock' && kind !== 'price')) {
      fail(422, 'Data pantauan tidak lengkap.')
    }
    removeWatch(db, req.user.id, productId, kind)
    res.json({ watches: listWatchesForUser(db, req.user.id) })
  })

  /* ── Paspor produk (garansi & keaslian digital) ──────────── */
  app.get('/api/passports', requireRole('user'), (req, res) => {
    res.json({ passports: listPassportsForUser(db, req.user.id) })
  })

  // Verifikasi publik hanya dengan kode acak — tanpa data akun atau alamat pembeli.
  app.get('/api/passports/:code', (req, res) => {
    const passport = findPublicPassport(db, normalizePassportCode(req.params.code))
    if (!passport) {
      fail(404, 'Paspor produk tidak ditemukan. Periksa kembali kode pada kartu keaslian Anda.')
    }
    res.json({ passport })
  })

  /* ── Profil ukuran & alamat pengiriman tersimpan ─────────── */
  app.get('/api/profile', requireAuth, (req, res) => {
    res.json({ sizes: readSizes(db, req.user.id), address: readAddress(db, req.user.id) })
  })

  app.put('/api/profile/sizes', requireRole('user'), (req, res) => {
    const { errors, sizes } = normalizeSizes(bodyObject(req))
    if (Object.keys(errors).length > 0) {
      fail(422, 'Periksa kembali ukuran yang Anda masukkan.', { errors })
    }
    res.json({ sizes: writeSizes(db, req.user.id, sizes) })
  })

  app.put('/api/profile/address', requireRole('user'), (req, res) => {
    const address = validateSavedAddress(bodyObject(req))
    res.json({ address: writeAddress(db, req.user.id, address) })
  })

  app.delete('/api/profile/address', requireRole('user'), (req, res) => {
    res.json({ address: clearAddress(db, req.user.id) })
  })

  /* ── Wishlist hadiah yang bisa dibagikan ─────────────────── */
  app.get('/api/gift-wishlist', requireRole('user'), (req, res) => {
    res.json({ gift: readGiftWishlist(db, req.user.id) })
  })

  app.put('/api/gift-wishlist', requireRole('user'), (req, res) => {
    const body = bodyObject(req)
    const gift = saveGiftWishlist(db, {
      userId: req.user.id,
      userName: req.user.name,
      enabled: Boolean(body.enabled),
      items: Array.isArray(body.items) ? body.items : [],
      note: cleanText(body.note, 160),
      displayName: cleanText(body.displayName, 40),
      regenerate: Boolean(body.regenerate),
    })
    res.json({ gift })
  })

  // Halaman hadiah publik: hanya produk aktif & nama panggilan — tanpa email pembeli.
  app.get('/api/gift-wishlists/:token', (req, res) => {
    const gift = getPublicGift(db, String(req.params.token || ''))
    if (!gift) fail(404, 'Wishlist hadiah tidak ditemukan atau tautannya sudah dinonaktifkan.')
    res.json({ gift })
  })

  /* ── Lacak pesanan publik (tautan acak, tanpa data sensitif) ─ */
  app.get('/api/track/:token', (req, res) => {
    const tracking = getPublicTracking(db, String(req.params.token || ''))
    if (!tracking) fail(404, 'Tautan lacak tidak ditemukan atau sudah dinonaktifkan.')
    res.json({ tracking })
  })

  /* ── API 404 ─────────────────────────────────────────────── */
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' })
  })

  /* ── Frontend hasil build ────────────────────────────────── */
  const indexFile = path.join(distDir, 'index.html')
  if (fs.existsSync(indexFile)) {
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders(res, filePath) {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
          }
        },
      }),
    )
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache')
      res.sendFile(indexFile)
    })
  } else {
    app.get('/', (_req, res) => {
      res
        .status(503)
        .type('text/plain')
        .send('Frontend belum dibangun. Jalankan "npm run build" lalu mulai server ini lagi.')
    })
  }

  /* ── Penanganan galat ────────────────────────────────────── */
  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, _next) => {
    if (res.headersSent) return
    if (error instanceof HttpError) {
      res.status(error.status).json({ error: error.message, ...error.extra })
      return
    }
    if (error?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Format permintaan tidak valid.' })
      return
    }
    if (error?.type === 'entity.too.large') {
      res.status(413).json({ error: 'Data yang dikirim terlalu besar.' })
      return
    }
    console.error('[KANA API]', error)
    res.status(500).json({ error: 'Terjadi kendala di server. Silakan coba lagi beberapa saat.' })
  })

  return app
}

export { ORDER_STATUSES, STATUS_LABELS, NEXT_STATUSES }
