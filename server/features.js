/* Fitur lintas-modul KANA: notifikasi, daftar tunggu & pantau harga, paspor produk,
   wishlist hadiah, tautan lacak publik, dan profil ukuran.
   Modul ini hanya berbicara dengan database SQLite yang diberikan (tanpa Express). */
import { randomBytes, randomInt } from 'node:crypto'
import { getProduct, listOrderEvents } from './db.js'

export const ORDER_STATUSES = ['processing', 'packed', 'shipped', 'completed', 'cancelled']

export const STATUS_LABELS = {
  processing: 'Diproses',
  packed: 'Dikemas',
  shipped: 'Dikirim',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
}

export const NEXT_STATUSES = {
  processing: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['completed'],
  completed: [],
  cancelled: [],
}

export const DEFAULT_STATUS_NOTES = {
  processing: 'Pesanan diterima dan menunggu diproses.',
  packed: 'Pesanan sedang dikemas oleh tim KANA.',
  shipped: 'Pesanan telah diserahkan ke kurir.',
  completed: 'Pesanan telah diterima pelanggan.',
  cancelled: 'Pesanan dibatalkan; stok produk dikembalikan.',
}

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/
const ITEM_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function nowIso() {
  return new Date().toISOString()
}

function parseJson(value, fallback) {
  try {
    const parsed = JSON.parse(value)
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

export function createToken(bytes = 18) {
  return randomBytes(bytes).toString('base64url')
}

export function isToken(value) {
  return typeof value === 'string' && TOKEN_PATTERN.test(value)
}

export function formatRupiah(value) {
  const number = Number(value) || 0
  return `Rp${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(number)}`
}

/* ── Notifikasi ──────────────────────────────────────────────── */

export function serializeNotification(row) {
  return {
    id: Number(row.id),
    kind: row.kind,
    title: row.title,
    message: row.message,
    link: row.link || '',
    read: Boolean(row.read_at),
    readAt: row.read_at || null,
    createdAt: row.created_at,
  }
}

export function createNotification(
  db,
  { userId, kind, title, message, link = '', meta = null, createdAt = nowIso() },
) {
  const result = db
    .prepare(
      `INSERT INTO notifications (user_id, kind, title, message, link, meta_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(userId, kind, title, message, link, JSON.stringify(meta || {}), createdAt)
  return Number(result.lastInsertRowid)
}

export function countUnreadNotifications(db, userId) {
  const row = db
    .prepare('SELECT COUNT(*) AS total FROM notifications WHERE user_id = ? AND read_at IS NULL')
    .get(userId)
  return Number(row?.total || 0)
}

export function listNotificationsForUser(db, userId, limit = 40) {
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT ?')
    .all(userId, limit)
  return { notifications: rows.map(serializeNotification), unread: countUnreadNotifications(db, userId) }
}

export function markNotificationRead(db, userId, id) {
  const row = db
    .prepare('SELECT * FROM notifications WHERE id = ? AND user_id = ?')
    .get(Number(id), userId)
  if (!row) return null
  if (!row.read_at) {
    db.prepare('UPDATE notifications SET read_at = ? WHERE id = ?').run(nowIso(), row.id)
  }
  const updated = db.prepare('SELECT * FROM notifications WHERE id = ?').get(row.id)
  return serializeNotification(updated)
}

export function markAllNotificationsRead(db, userId) {
  db.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL').run(
    nowIso(),
    userId,
  )
}

export function notifyPassportsIssued(db, { userId, orderId, count, createdAt = nowIso() }) {
  createNotification(db, {
    userId,
    kind: 'passport',
    title: 'Paspor produk Anda telah terbit',
    message: `${count} paspor digital untuk pesanan ${orderId} siap dilihat di Koleksi Saya.`,
    link: '/akun?bagian=paspor',
    meta: { orderId },
    createdAt,
  })
}

export function notifyOrderStatusByAdmin(
  db,
  { userId, orderId, status, note = '', voidedPassports = 0, createdAt = nowIso() },
) {
  const label = STATUS_LABELS[status] || status
  const detail = note || DEFAULT_STATUS_NOTES[status] || ''
  const cancelled = status === 'cancelled'
  const title = cancelled ? `Pesanan ${orderId} dibatalkan` : `Pesanan ${orderId} · ${label}`
  let message
  if (cancelled) {
    const voidNote =
      voidedPassports > 0
        ? `${voidedPassports} paspor produk pada pesanan ini dinonaktifkan.`
        : ''
    message = `Admin membatalkan pesanan Anda. ${detail} ${voidNote}`.replace(/\s+/g, ' ').trim()
  } else {
    message = `Status pesanan Anda kini ${label}. ${detail}`.replace(/\s+/g, ' ').trim()
  }
  createNotification(db, {
    userId,
    kind: 'order_status',
    title,
    message,
    link: '/akun?bagian=pesanan',
    meta: { orderId, status },
    createdAt,
  })
}

export function notifyPassportsVoided(
  db,
  { userId, orderId, count, createdAt = nowIso() },
) {
  if (count <= 0) return
  createNotification(db, {
    userId,
    kind: 'passport',
    title: 'Paspor produk dinonaktifkan',
    message: `Pesanan ${orderId} dibatalkan, sehingga ${count} paspor produk terkait tidak lagi aktif.`,
    link: '/akun?bagian=paspor',
    meta: { orderId },
    createdAt,
  })
}

/* ── Daftar tunggu & pantau harga ────────────────────────────── */

export function serializeWatch(row) {
  return {
    id: Number(row.id),
    productId: row.product_id,
    kind: row.kind,
    targetPrice: row.target_price ?? null,
    createdAt: row.created_at,
  }
}

export function listWatchesForUser(db, userId) {
  return db
    .prepare('SELECT * FROM product_watches WHERE user_id = ? ORDER BY created_at DESC, id DESC')
    .all(userId)
    .map(serializeWatch)
}

export function upsertWatch(db, { userId, productId, kind, targetPrice = null }) {
  const createdAt = nowIso()
  db.prepare(
    `INSERT INTO product_watches (user_id, product_id, kind, target_price, created_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, product_id, kind)
     DO UPDATE SET target_price = excluded.target_price, created_at = excluded.created_at`,
  ).run(userId, productId, kind, targetPrice, createdAt)
  const row = db
    .prepare('SELECT * FROM product_watches WHERE user_id = ? AND product_id = ? AND kind = ?')
    .get(userId, productId, kind)
  return serializeWatch(row)
}

export function removeWatch(db, userId, productId, kind) {
  return (
    db
      .prepare('DELETE FROM product_watches WHERE user_id = ? AND product_id = ? AND kind = ?')
      .run(userId, productId, kind).changes > 0
  )
}

/** Melengkapi produk (khusus admin) dengan jumlah orang yang menunggu restock / memantau harga. */
export function attachWatcherCounts(db, products) {
  const rows = db
    .prepare('SELECT product_id, kind, COUNT(*) AS total FROM product_watches GROUP BY product_id, kind')
    .all()
  const counts = new Map()
  rows.forEach((row) => {
    const entry = counts.get(row.product_id) || { stock: 0, price: 0 }
    if (row.kind === 'stock' || row.kind === 'price') entry[row.kind] = Number(row.total)
    counts.set(row.product_id, entry)
  })
  return products.map((product) => ({
    ...product,
    watchers: counts.get(product.id) || { stock: 0, price: 0 },
  }))
}

/**
 * Dipanggil setiap kali stok/harga produk berubah (edit admin, pembatalan pesanan,
 * reset/restore katalog). Mengirim notifikasi ke pemantau yang relevan.
 * - Stok: hanya transisi 0 → tersedia pada produk aktif; daftar tunggu sekali pakai.
 * - Harga: hanya saat harga turun di bawah harga yang dipantau; acuan diperbarui.
 */
export function processProductChange(db, before, after) {
  if (!after || after.status !== 'active') return
  const createdAt = nowIso()
  const beforeStock = before ? Math.max(0, Number(before.stock) || 0) : 0
  const afterStock = Math.max(0, Number(after.stock) || 0)

  if (beforeStock <= 0 && afterStock > 0) {
    const watchers = db
      .prepare("SELECT * FROM product_watches WHERE product_id = ? AND kind = 'stock'")
      .all(after.id)
    watchers.forEach((watch) => {
      createNotification(db, {
        userId: watch.user_id,
        kind: 'stock_ready',
        title: `${after.name} kembali tersedia`,
        message: `Stok ${after.name} sudah tersedia lagi. Miliki sebelum habis kembali.`,
        link: `/product/${after.slug}`,
        meta: { productId: after.id, stock: afterStock },
        createdAt,
      })
      db.prepare('DELETE FROM product_watches WHERE id = ?').run(watch.id)
    })
  }

  if (before && after.price < before.price) {
    const watchers = db
      .prepare(
        "SELECT * FROM product_watches WHERE product_id = ? AND kind = 'price' AND target_price > ?",
      )
      .all(after.id, after.price)
    watchers.forEach((watch) => {
      createNotification(db, {
        userId: watch.user_id,
        kind: 'price_drop',
        title: `Harga ${after.name} turun`,
        message: `Harga ${after.name} kini ${formatRupiah(after.price)}, di bawah harga yang Anda pantau (${formatRupiah(watch.target_price)}).`,
        link: `/product/${after.slug}`,
        meta: { productId: after.id, price: after.price, targetPrice: watch.target_price },
        createdAt,
      })
      db.prepare('UPDATE product_watches SET target_price = ? WHERE id = ?').run(
        after.price,
        watch.id,
      )
    })
  }
}

/* ── Paspor Produk ───────────────────────────────────────────── */

const PASSPORT_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const PASSPORT_CATEGORY_LETTER = { watches: 'W', bags: 'B', eyewear: 'E', jewelry: 'J' }
export const PASSPORT_PATTERN = /^KNA-[WBEJ]-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/

export function normalizePassportCode(value) {
  return typeof value === 'string' ? value.trim().toUpperCase() : ''
}

function passportGroup() {
  let group = ''
  for (let index = 0; index < 4; index += 1) {
    group += PASSPORT_ALPHABET[randomInt(0, PASSPORT_ALPHABET.length)]
  }
  return group
}

function generatePassportCode(db, category) {
  const letter = PASSPORT_CATEGORY_LETTER[category] || 'X'
  const exists = db.prepare('SELECT 1 FROM passports WHERE code = ?')
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const code = `KNA-${letter}-${passportGroup()}-${passportGroup()}`
    if (!exists.get(code)) return code
  }
  throw new Error('Tidak dapat membuat kode paspor unik.')
}

function warrantyMonthsFor(product) {
  const specs = Array.isArray(product.specs) ? product.specs : []
  const row = specs.find((spec) => Array.isArray(spec) && /kelengkapan/i.test(String(spec[0] || '')))
  const match = row ? /garansi\s+(\d+)\s*tahun/i.exec(String(row[1] || '')) : null
  if (match) return Math.min(120, Math.max(1, Number(match[1]) * 12))
  return product.category === 'eyewear' ? 12 : 24
}

function addMonthsIso(iso, months) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const copy = new Date(date.getTime())
  copy.setUTCMonth(copy.getUTCMonth() + months)
  return copy.toISOString()
}

function passportSpecs(product) {
  const specs = Array.isArray(product.specs) ? product.specs : []
  return specs
    .filter(
      (spec) =>
        Array.isArray(spec) &&
        /^(material|dimensi|ukuran|panjang|kelengkapan|lindungan)$/i.test(String(spec[0] || '').trim()),
    )
    .slice(0, 5)
    .map(([label, value]) => [String(label), String(value)])
}

/** Menerbitkan satu paspor acak per unit barang yang dipesan. Mengembalikan jumlahnya. */
export function issuePassportsForOrder(db, orderId, userId, items, purchasedAt) {
  const insert = db.prepare(
    `INSERT INTO passports (
       code, order_id, user_id, product_id, product_name, category, color, image, purchased_at,
       warranty_months, warranty_ends_at, care, specs_json, status, void_reason, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', '', ?)`,
  )
  let count = 0
  items.forEach((item) => {
    const product = getProduct(db, item.id ?? item.productId)
    const qty = Math.max(0, Math.floor(Number(item.qty) || 0))
    if (!product || qty < 1) return
    const months = warrantyMonthsFor(product)
    const warrantyEndsAt = addMonthsIso(purchasedAt, months)
    const specs = JSON.stringify(passportSpecs(product))
    for (let unit = 0; unit < qty; unit += 1) {
      const code = generatePassportCode(db, product.category)
      insert.run(
        code,
        orderId,
        userId,
        product.id,
        product.name,
        product.category,
        item.color || product.colors[0]?.name || '',
        product.images[0] || '',
        purchasedAt,
        months,
        warrantyEndsAt,
        product.care || '',
        specs,
        purchasedAt,
      )
      count += 1
    }
  })
  return count
}

export function voidPassportsForOrder(db, orderId, reason) {
  return db
    .prepare(
      "UPDATE passports SET status = 'void', void_reason = ? WHERE order_id = ? AND status = 'active'",
    )
    .run(reason || 'Pesanan dibatalkan.', orderId).changes
}

export function serializePassport(row) {
  if (!row) return null
  return {
    code: row.code,
    productId: row.product_id,
    productName: row.product_name,
    category: row.category,
    color: row.color,
    image: row.image,
    purchasedAt: row.purchased_at,
    warrantyMonths: row.warranty_months,
    warrantyEndsAt: row.warranty_ends_at,
    care: row.care,
    specs: parseJson(row.specs_json, []),
    status: row.status,
    voidReason: row.void_reason || '',
    createdAt: row.created_at,
  }
}

export function listPassportsForUser(db, userId) {
  return db
    .prepare('SELECT * FROM passports WHERE user_id = ? ORDER BY purchased_at DESC, code ASC')
    .all(userId)
    .map(serializePassport)
}

export function findPublicPassport(db, rawCode) {
  const code = normalizePassportCode(rawCode)
  if (!PASSPORT_PATTERN.test(code)) return null
  const row = db.prepare('SELECT * FROM passports WHERE code = ?').get(code)
  return serializePassport(row)
}

/* ── Profil ukuran ───────────────────────────────────────────── */

export const SIZE_RULES = {
  wristCm: {
    label: 'Lingkar pergelangan tangan',
    unit: 'cm',
    min: 12,
    max: 24,
    step: 0.1,
    message: 'Lingkar pergelangan tangan harus 12–24 cm.',
  },
  ringSize: {
    label: 'Ukuran cincin (US)',
    unit: 'US',
    min: 4,
    max: 14,
    step: 0.5,
    message: 'Ukuran cincin (US) harus 4–14.',
  },
  faceWidthMm: {
    label: 'Lebar wajah',
    unit: 'mm',
    min: 110,
    max: 180,
    step: 1,
    message: 'Lebar wajah harus 110–180 mm.',
  },
}

const EMPTY_SIZES = { wristCm: null, ringSize: null, faceWidthMm: null }

export function normalizeSizes(input) {
  const source = input && typeof input === 'object' ? input : {}
  const errors = {}
  const sizes = { ...EMPTY_SIZES }
  Object.entries(SIZE_RULES).forEach(([key, rule]) => {
    const raw = source[key]
    if (raw === null || raw === undefined) return
    const text = String(raw).trim().replace(',', '.')
    if (text === '') return
    const value = Number(text)
    if (!Number.isFinite(value) || value < rule.min || value > rule.max) {
      errors[key] = rule.message
      return
    }
    sizes[key] = Number(value.toFixed(1))
  })
  return { errors, sizes }
}

export function readSizes(db, userId) {
  const row = db.prepare('SELECT sizes_json, updated_at FROM user_profiles WHERE user_id = ?').get(userId)
  if (!row) return { ...EMPTY_SIZES, updatedAt: null }
  const stored = parseJson(row.sizes_json, {})
  const sizes = { ...EMPTY_SIZES }
  Object.keys(EMPTY_SIZES).forEach((key) => {
    const value = Number(stored?.[key])
    sizes[key] = Number.isFinite(value) && stored?.[key] !== null ? value : null
  })
  return { ...sizes, updatedAt: row.updated_at || null }
}

export function writeSizes(db, userId, sizes) {
  const updatedAt = nowIso()
  const payload = {
    wristCm: sizes.wristCm ?? null,
    ringSize: sizes.ringSize ?? null,
    faceWidthMm: sizes.faceWidthMm ?? null,
  }
  db.prepare(
    `INSERT INTO user_profiles (user_id, sizes_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET sizes_json = excluded.sizes_json, updated_at = excluded.updated_at`,
  ).run(userId, JSON.stringify(payload), updatedAt)
  return readSizes(db, userId)
}

/* ── Alamat pengiriman tersimpan (Buku Alamat) ───────────────── */

const EMPTY_ADDRESS = {
  fullName: '',
  phone: '',
  address: '',
  city: '',
  province: '',
  postalCode: '',
}

export function readAddress(db, userId) {
  const row = db.prepare('SELECT address_json, updated_at FROM user_profiles WHERE user_id = ?').get(userId)
  const stored = parseJson(row?.address_json, {})
  const address = { ...EMPTY_ADDRESS }
  Object.keys(EMPTY_ADDRESS).forEach((key) => {
    address[key] = typeof stored?.[key] === 'string' ? stored[key] : ''
  })
  const complete = Boolean(
    address.fullName && address.phone && address.address && address.city && address.province && address.postalCode,
  )
  return { ...address, complete, updatedAt: complete ? row?.updated_at || null : null }
}

export function writeAddress(db, userId, address) {
  const updatedAt = nowIso()
  const payload = {}
  Object.keys(EMPTY_ADDRESS).forEach((key) => {
    payload[key] = String(address?.[key] || '').trim()
  })
  db.prepare(
    `INSERT INTO user_profiles (user_id, sizes_json, address_json, updated_at)
     VALUES (?, '{}', ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET address_json = excluded.address_json, updated_at = excluded.updated_at`,
  ).run(userId, JSON.stringify(payload), updatedAt)
  return readAddress(db, userId)
}

export function clearAddress(db, userId) {
  db.prepare(
    `UPDATE user_profiles SET address_json = '{}', updated_at = ? WHERE user_id = ?`,
  ).run(nowIso(), userId)
  return readAddress(db, userId)
}

/* ── Wishlist hadiah ─────────────────────────────────────────── */

function sanitizeGiftItems(db, rawItems) {
  const list = Array.isArray(rawItems) ? rawItems : []
  const seen = new Set()
  const items = []
  list.forEach((raw) => {
    if (items.length >= 40) return
    const id = typeof raw === 'string' ? raw.trim() : ''
    if (!id || !ITEM_ID_PATTERN.test(id) || id.length > 80 || seen.has(id)) return
    const product = getProduct(db, id)
    if (!product || product.status !== 'active') return
    seen.add(id)
    items.push(id)
  })
  return items
}

function generateGiftToken(db) {
  const exists = db.prepare('SELECT 1 FROM gift_wishlists WHERE token = ?')
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const token = createToken()
    if (!exists.get(token)) return token
  }
  throw new Error('Tidak dapat membuat token wishlist hadiah.')
}

function giftOwnerView(row) {
  if (!row) {
    return {
      enabled: false,
      token: null,
      displayName: '',
      note: '',
      items: [],
      updatedAt: null,
    }
  }
  const enabled = Boolean(row.active)
  return {
    enabled,
    token: enabled ? row.token : null,
    displayName: row.display_name || '',
    note: row.note || '',
    items: parseJson(row.items_json, []),
    updatedAt: row.updated_at || null,
  }
}

export function readGiftWishlist(db, userId) {
  const row = db.prepare('SELECT * FROM gift_wishlists WHERE user_id = ?').get(userId)
  return giftOwnerView(row)
}

export function saveGiftWishlist(
  db,
  { userId, userName = '', enabled = false, items = [], note = '', displayName = '', regenerate = false },
) {
  const existing = db.prepare('SELECT * FROM gift_wishlists WHERE user_id = ?').get(userId)
  const cleanedItems = sanitizeGiftItems(db, items)
  const cleanedNote = String(note || '').trim().slice(0, 160)
  const fallbackName = String(userName || '').trim().split(/\s+/)[0]?.slice(0, 24) || 'Sahabat KANA'
  const cleanedName = String(displayName || '').trim().slice(0, 40) || fallbackName
  const updatedAt = nowIso()

  if (!enabled) {
    if (existing) {
      db.prepare(
        `UPDATE gift_wishlists
         SET token = NULL, active = 0, display_name = ?, note = ?, items_json = ?, updated_at = ?
         WHERE user_id = ?`,
      ).run(cleanedName, cleanedNote, JSON.stringify(cleanedItems), updatedAt, userId)
    } else {
      db.prepare(
        `INSERT INTO gift_wishlists (user_id, token, active, display_name, note, items_json, created_at, updated_at)
         VALUES (?, NULL, 0, ?, ?, ?, ?, ?)`,
      ).run(userId, cleanedName, cleanedNote, JSON.stringify(cleanedItems), updatedAt, updatedAt)
    }
    return readGiftWishlist(db, userId)
  }

  const keepToken = existing?.active && existing.token && !regenerate ? existing.token : null
  const token = keepToken || generateGiftToken(db)
  if (existing) {
    db.prepare(
      `UPDATE gift_wishlists
       SET token = ?, active = 1, display_name = ?, note = ?, items_json = ?, updated_at = ?
       WHERE user_id = ?`,
    ).run(token, cleanedName, cleanedNote, JSON.stringify(cleanedItems), updatedAt, userId)
  } else {
    db.prepare(
      `INSERT INTO gift_wishlists (user_id, token, active, display_name, note, items_json, created_at, updated_at)
       VALUES (?, ?, 1, ?, ?, ?, ?, ?)`,
    ).run(userId, token, cleanedName, cleanedNote, JSON.stringify(cleanedItems), updatedAt, updatedAt)
  }
  return readGiftWishlist(db, userId)
}

export function getPublicGift(db, token) {
  if (!isToken(token)) return null
  const row = db.prepare('SELECT * FROM gift_wishlists WHERE token = ? AND active = 1').get(token)
  if (!row) return null
  const ids = parseJson(row.items_json, [])
  const items = (Array.isArray(ids) ? ids : [])
    .map((id) => getProduct(db, id))
    .filter((product) => product && product.status === 'active' && product.images.length > 0)
  return {
    displayName: row.display_name || 'Sahabat KANA',
    note: row.note || '',
    updatedAt: row.updated_at || null,
    items,
  }
}

/* ── Tautan lacak pesanan publik ─────────────────────────────── */

export function generateOrderShareToken(db) {
  const exists = db.prepare('SELECT 1 FROM orders WHERE share_token = ?')
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const token = createToken()
    if (!exists.get(token)) return token
  }
  throw new Error('Tidak dapat membuat token lacak pesanan.')
}

export function getPublicTracking(db, token) {
  if (!isToken(token)) return null
  const row = db
    .prepare('SELECT * FROM orders WHERE share_token = ? AND share_enabled = 1')
    .get(token)
  if (!row) return null
  const timeline = listOrderEvents(db, row.id).map((event) => ({
    status: event.status,
    label: STATUS_LABELS[event.status] || event.status,
    note: event.note || '',
    createdAt: event.createdAt,
  }))
  return {
    orderNumber: row.id,
    status: row.status,
    statusLabel: STATUS_LABELS[row.status] || row.status,
    estimatedDelivery: row.estimated_delivery,
    courier: { label: row.shipping_label, eta: row.shipping_eta },
    courierName: row.courier_label || '',
    trackingNumber: row.tracking_number || '',
    paymentStatus: row.payment_status || 'pending',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    timeline,
  }
}
