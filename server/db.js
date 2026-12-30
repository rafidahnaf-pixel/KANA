import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { cloneSeedCatalog, sanitizeProduct } from '../src/data/catalog.js'
import { hashPassword } from './security.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const DEFAULT_DB_PATH = path.join(HERE, '..', 'data', 'kana.sqlite')

export const DEMO_SEED_ACCOUNTS = [
  {
    id: 'user-admin',
    name: 'Admin KANA',
    email: 'admin@kana.id',
    phone: '0812-0000-0001',
    role: 'admin',
    password: 'admin123',
    createdAt: '2026-01-05T08:00:00.000Z',
  },
  {
    id: 'user-demo',
    name: 'Rani Kusuma',
    email: 'rani@kana.id',
    phone: '0812-3456-7890',
    role: 'user',
    password: 'user123',
    createdAt: '2026-11-08T09:30:00.000Z',
  },
]

const SCHEMA = `
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL CHECK (role IN ('admin', 'user')),
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    status TEXT NOT NULL CHECK (status IN ('processing', 'packed', 'shipped', 'completed', 'cancelled')),
    customer_json TEXT NOT NULL,
    items_json TEXT NOT NULL,
    subtotal INTEGER NOT NULL,
    shipping_cost INTEGER NOT NULL,
    total INTEGER NOT NULL,
    item_count INTEGER NOT NULL,
    shipping_id TEXT NOT NULL,
    shipping_label TEXT NOT NULL,
    shipping_eta TEXT NOT NULL,
    payment_id TEXT NOT NULL,
    payment_label TEXT NOT NULL,
    is_gift INTEGER NOT NULL DEFAULT 0,
    gift_note TEXT NOT NULL DEFAULT '',
    estimated_delivery TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    share_token TEXT,
    share_enabled INTEGER NOT NULL DEFAULT 0,
    promo_code TEXT NOT NULL DEFAULT '',
    promo_label TEXT NOT NULL DEFAULT '',
    discount INTEGER NOT NULL DEFAULT 0,
    shipping_discount INTEGER NOT NULL DEFAULT 0,
    payment_status TEXT NOT NULL DEFAULT 'pending',
    payment_code TEXT NOT NULL DEFAULT '',
    paid_at TEXT,
    tracking_number TEXT NOT NULL DEFAULT '',
    courier TEXT NOT NULL DEFAULT '',
    courier_label TEXT NOT NULL DEFAULT '',
    shipping_zone TEXT NOT NULL DEFAULT '',
    weight_grams INTEGER NOT NULL DEFAULT 0,
    shipped_at TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_orders_user_created ON orders(user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

  CREATE TABLE IF NOT EXISTS order_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    status TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    actor_id TEXT,
    actor_name TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_order_events_order ON order_events(order_id, id);

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    link TEXT NOT NULL DEFAULT '',
    meta_json TEXT NOT NULL DEFAULT '{}',
    read_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, id DESC);

  CREATE TABLE IF NOT EXISTS product_watches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('stock', 'price')),
    target_price INTEGER,
    created_at TEXT NOT NULL,
    UNIQUE (user_id, product_id, kind)
  );

  CREATE INDEX IF NOT EXISTS idx_product_watches_product ON product_watches(product_id, kind);

  CREATE TABLE IF NOT EXISTS user_profiles (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    sizes_json TEXT NOT NULL DEFAULT '{}',
    address_json TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS gift_wishlists (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    token TEXT UNIQUE,
    active INTEGER NOT NULL DEFAULT 0,
    display_name TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS passports (
    code TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL,
    product_name TEXT NOT NULL,
    category TEXT NOT NULL,
    color TEXT NOT NULL,
    image TEXT NOT NULL DEFAULT '',
    purchased_at TEXT NOT NULL,
    warranty_months INTEGER NOT NULL DEFAULT 24,
    warranty_ends_at TEXT NOT NULL,
    care TEXT NOT NULL DEFAULT '',
    specs_json TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'void')),
    void_reason TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_passports_user ON passports(user_id, purchased_at DESC);
  CREATE INDEX IF NOT EXISTS idx_passports_order ON passports(order_id);

  CREATE TABLE IF NOT EXISTS product_reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id TEXT NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    title TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '',
    size TEXT NOT NULL DEFAULT '',
    photos_json TEXT NOT NULL DEFAULT '[]',
    verified INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (product_id, user_id)
  );

  CREATE INDEX IF NOT EXISTS idx_product_reviews_product ON product_reviews(product_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS product_review_stats (
    product_id TEXT PRIMARY KEY,
    base_rating REAL NOT NULL DEFAULT 0,
    base_reviews INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS message_outbox (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    order_id TEXT NOT NULL DEFAULT '',
    channel TEXT NOT NULL CHECK (channel IN ('email', 'whatsapp')),
    template TEXT NOT NULL DEFAULT '',
    recipient TEXT NOT NULL DEFAULT '',
    subject TEXT NOT NULL,
    subject_en TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL,
    body_en TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'sent',
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_message_outbox_user ON message_outbox(user_id, id DESC);
`

/* Basis data lama (sebelum fitur tautan lacak) belum memiliki kolom berbagi pesanan. */
function migrateLegacyTables(db) {
  const orderColumns = new Set(db.prepare('PRAGMA table_info(orders)').all().map((column) => column.name))
  if (!orderColumns.has('share_token')) db.exec('ALTER TABLE orders ADD COLUMN share_token TEXT')
  const orderMigrations = [
    ['share_enabled', 'INTEGER NOT NULL DEFAULT 0'],
    ['promo_code', "TEXT NOT NULL DEFAULT ''"],
    ['promo_label', "TEXT NOT NULL DEFAULT ''"],
    ['discount', 'INTEGER NOT NULL DEFAULT 0'],
    ['shipping_discount', 'INTEGER NOT NULL DEFAULT 0'],
    ['payment_status', "TEXT NOT NULL DEFAULT 'pending'"],
    ['payment_code', "TEXT NOT NULL DEFAULT ''"],
    ['paid_at', 'TEXT'],
    ['tracking_number', "TEXT NOT NULL DEFAULT ''"],
    ['courier', "TEXT NOT NULL DEFAULT ''"],
    ['courier_label', "TEXT NOT NULL DEFAULT ''"],
    ['shipping_zone', "TEXT NOT NULL DEFAULT ''"],
    ['weight_grams', 'INTEGER NOT NULL DEFAULT 0'],
    ['shipped_at', 'TEXT'],
  ]
  orderMigrations.forEach(([column, definition]) => {
    if (!orderColumns.has(column)) {
      db.exec(`ALTER TABLE orders ADD COLUMN ${column} ${definition}`)
    }
  })
  const profileColumns = new Set(
    db.prepare('PRAGMA table_info(user_profiles)').all().map((column) => column.name),
  )
  if (!profileColumns.has('address_json')) {
    db.exec("ALTER TABLE user_profiles ADD COLUMN address_json TEXT NOT NULL DEFAULT '{}'")
  }
  const outboxColumns = new Set(
    db.prepare('PRAGMA table_info(message_outbox)').all().map((column) => column.name),
  )
  const outboxMigrations = [
    ['subject_en', "TEXT NOT NULL DEFAULT ''"],
    ['body_en', "TEXT NOT NULL DEFAULT ''"],
  ]
  outboxMigrations.forEach(([column, definition]) => {
    if (!outboxColumns.has(column)) {
      db.exec(`ALTER TABLE message_outbox ADD COLUMN ${column} ${definition}`)
    }
  })
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_share_token ON orders(share_token) WHERE share_token IS NOT NULL')
  db.exec('CREATE INDEX IF NOT EXISTS idx_gift_wishlists_token ON gift_wishlists(token)')
}

function ensureParentDirectory(dbPath) {
  if (!dbPath || dbPath === ':memory:') return
  fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true })
}

function seedUsers(db) {
  const find = db.prepare('SELECT id FROM users WHERE id = ? OR email = ?')
  const insert = db.prepare(
    `INSERT INTO users (id, name, email, phone, role, password_hash, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
  DEMO_SEED_ACCOUNTS.forEach((account) => {
    if (find.get(account.id, account.email)) return
    insert.run(
      account.id,
      account.name,
      account.email,
      account.phone,
      account.role,
      hashPassword(account.password),
      account.createdAt,
    )
  })
}

function seedCatalog(db) {
  const seeded = db.prepare("SELECT value FROM meta WHERE key = 'catalog_seeded'").get()
  if (seeded) return

  const insert = db.prepare(
    'INSERT INTO products (id, slug, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
  )
  const now = new Date().toISOString()
  cloneSeedCatalog().forEach((product) => {
    insert.run(product.id, product.slug, JSON.stringify(product), now, now)
  })
  db.prepare("INSERT INTO meta (key, value) VALUES ('catalog_seeded', ?)").run(now)
}

function runInTransaction(db, callback) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = callback()
    db.exec('COMMIT')
    return result
  } catch (error) {
    try {
      db.exec('ROLLBACK')
    } catch {
      // Transaksi mungkin sudah dibatalkan otomatis oleh SQLite.
    }
    throw error
  }
}

export function openDatabase(dbPath = process.env.KANA_DB_PATH || DEFAULT_DB_PATH) {
  ensureParentDirectory(dbPath)
  const db = new DatabaseSync(dbPath)
  if (dbPath !== ':memory:') {
    try {
      db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;')
    } catch {
      // Beberapa sistem berkas tidak mendukung WAL; SQLite tetap berjalan.
    }
  }
  db.exec('PRAGMA foreign_keys = ON;')
  db.exec(SCHEMA)
  migrateLegacyTables(db)

  runInTransaction(db, () => {
    seedUsers(db)
    seedCatalog(db)
  })
  db.exec('DELETE FROM sessions WHERE expires_at <= ' + `'${new Date().toISOString()}'`)
  return db
}

export { runInTransaction }

/* ── Pengguna & sesi ─────────────────────────────────────── */

export function publicUser(row) {
  if (!row) return null
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    role: row.role,
    createdAt: row.created_at ?? row.createdAt,
  }
}

export function findUserByEmail(db, email) {
  return db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).toLowerCase()) || null
}

/* ── Katalog ─────────────────────────────────────────────── */

function mapProductRow(row) {
  if (!row) return null
  try {
    return sanitizeProduct(JSON.parse(row.data))
  } catch {
    return null
  }
}

export function listProducts(db, { includeDrafts = false } = {}) {
  const rows = db.prepare('SELECT id, slug, data FROM products ORDER BY rowid ASC').all()
  const products = rows.map(mapProductRow).filter(Boolean)
  return includeDrafts ? products : products.filter((product) => product.status === 'active')
}

export function getProduct(db, id) {
  const row = db.prepare('SELECT data FROM products WHERE id = ?').get(String(id))
  return mapProductRow(row)
}

export function insertProduct(db, product, { replace = false } = {}) {
  const now = new Date().toISOString()
  const sql = replace
    ? `INSERT INTO products (id, slug, data, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET slug = excluded.slug, data = excluded.data, updated_at = excluded.updated_at`
    : 'INSERT INTO products (id, slug, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
  db.prepare(sql).run(product.id, product.slug, JSON.stringify(product), now, now)
}

export function updateProductRow(db, product) {
  const result = db
    .prepare('UPDATE products SET slug = ?, data = ?, updated_at = ? WHERE id = ?')
    .run(product.slug, JSON.stringify(product), new Date().toISOString(), product.id)
  return result.changes > 0
}

export function deleteProductRow(db, id) {
  return db.prepare('DELETE FROM products WHERE id = ?').run(String(id)).changes > 0
}

export function replaceCatalog(db, products) {
  runInTransaction(db, () => {
    db.exec('DELETE FROM products')
    products.forEach((product) => insertProduct(db, product))
  })
}

/* ── Pesanan ─────────────────────────────────────────────── */

export function listOrderEvents(db, orderId) {
  return db
    .prepare(
      `SELECT status, note, actor_name, actor_role, created_at
       FROM order_events WHERE order_id = ? ORDER BY id ASC`,
    )
    .all(orderId)
    .map((event) => ({
      status: event.status,
      note: event.note,
      actorName: event.actor_name,
      actorRole: event.actor_role,
      createdAt: event.created_at,
    }))
}

export function serializeOrder(
  db,
  row,
  { includeAccount = false, includeEvents = true, includeShare = false } = {},
) {
  if (!row) return null
  let customer = {}
  let items = []
  try {
    customer = JSON.parse(row.customer_json)
  } catch {
    customer = {}
  }
  try {
    items = JSON.parse(row.items_json)
  } catch {
    items = []
  }

  const order = {
    id: row.id,
    userId: row.user_id,
    status: row.status,
    customer,
    items,
    subtotal: row.subtotal,
    shippingCost: row.shipping_cost,
    total: row.total,
    itemCount: row.item_count,
    shippingId: row.shipping_id,
    shippingLabel: row.shipping_label,
    shippingEta: row.shipping_eta,
    paymentId: row.payment_id,
    paymentLabel: row.payment_label,
    isGift: Boolean(row.is_gift),
    giftNote: row.gift_note || '',
    estimatedDelivery: row.estimated_delivery,
    promoCode: row.promo_code || '',
    promoLabel: row.promo_label || '',
    discount: Number(row.discount) || 0,
    shippingDiscount: Number(row.shipping_discount) || 0,
    paymentStatus: row.payment_status || 'pending',
    paymentCode: row.payment_code || '',
    paidAt: row.paid_at || null,
    trackingNumber: row.tracking_number || '',
    courier: row.courier || '',
    courierLabel: row.courier_label || '',
    shippingZone: row.shipping_zone || '',
    weightGrams: Number(row.weight_grams) || 0,
    shippedAt: row.shipped_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
  if (includeAccount) {
    order.account = {
      id: row.user_id,
      name: row.account_name || '',
      email: row.account_email || '',
    }
  }
  if (includeShare) {
    order.share = {
      enabled: Boolean(row.share_enabled && row.share_token),
      token: row.share_enabled && row.share_token ? row.share_token : null,
    }
  }
  if (includeEvents) order.events = listOrderEvents(db, row.id)
  return order
}

export function getOrderRow(db, id) {
  return db.prepare('SELECT * FROM orders WHERE id = ?').get(String(id)) || null
}

export function listOrdersForUser(db, userId) {
  return db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC')
    .all(userId)
}

export function listAllOrders(db) {
  return db
    .prepare(
      `SELECT o.*, u.name AS account_name, u.email AS account_email
       FROM orders o JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC, o.id DESC`,
    )
    .all()
}
