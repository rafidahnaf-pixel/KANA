import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { createApp } from './app.js'
import { openDatabase } from './db.js'
import { PASSPORT_PATTERN } from './features.js'
import { PROMOS, evaluatePromo } from '../src/data/promos.js'

let tempDir
let db
let server
let baseUrl

function makeClient() {
  let cookie = ''
  async function request(urlPath, { method = 'GET', body } = {}) {
    const headers = { Accept: 'application/json' }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (cookie) headers.Cookie = cookie
    const response = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const setCookie = response.headers.get('set-cookie')
    if (setCookie) {
      const pair = setCookie.split(';')[0]
      cookie = pair.endsWith('=') ? '' : pair
    }
    let data = null
    const text = await response.text()
    if (text) {
      try {
        data = JSON.parse(text)
      } catch {
        data = text
      }
    }
    return { status: response.status, data, headers: response.headers }
  }
  return {
    get: (urlPath) => request(urlPath),
    post: (urlPath, body = {}) => request(urlPath, { method: 'POST', body }),
    put: (urlPath, body = {}) => request(urlPath, { method: 'PUT', body }),
    patch: (urlPath, body = {}) => request(urlPath, { method: 'PATCH', body }),
    delete: (urlPath, body) => request(urlPath, { method: 'DELETE', body }),
    clearCookie() {
      cookie = ''
    },
  }
}

const VALID_CUSTOMER = {
  fullName: 'Rani Kusuma',
  email: 'rani@kana.id',
  phone: '0812-3456-7890',
  address: 'Jl. Senopati Raya No. 24, Kebayoran Baru',
  city: 'Jakarta Selatan',
  province: 'DKI Jakarta',
  postalCode: '12190',
  notes: 'Titip ke resepsionis',
}

function orderPayload(items, extra = {}) {
  return {
    customer: { ...VALID_CUSTOMER, ...(extra.customer || {}) },
    shippingId: extra.shippingId || 'reguler',
    courier: extra.courier || '',
    paymentId: extra.paymentId || 'qris',
    promoCode: extra.promoCode || '',
    isGift: Boolean(extra.isGift),
    giftNote: extra.giftNote || '',
    items,
  }
}

function productPayload(overrides = {}) {
  return {
    name: 'Uji Koleksi Nusantara',
    category: 'bags',
    price: '875000',
    compareAt: '990000',
    badge: 'New',
    tagline: 'Tas uji coba dari pengujian integrasi backend KANA.',
    description:
      'Tas uji coba ini dibuat khusus untuk pengujian integrasi backend dan tidak tampil di katalog awal KANA.',
    care: 'Bersihkan dengan kain lembut dan simpan di tempat kering.',
    stock: '8',
    status: 'active',
    featured: false,
    colors: [{ name: 'Tan', hex: '#b0613c' }],
    images: ['/images/bag-woven-tan.jpg'],
    specs: [{ label: 'Material', value: 'Kulit sapi full-grain' }],
    ...overrides,
  }
}

function productUpdatePayload(product, overrides = {}) {
  return {
    name: product.name,
    category: product.category,
    price: String(product.price),
    compareAt: product.compareAt ? String(product.compareAt) : '',
    badge: product.badge || '',
    tagline: product.tagline,
    description: product.description,
    care: product.care,
    stock: String(product.stock),
    status: product.status,
    featured: Number(product.featured) > 0,
    colors: product.colors,
    images: product.images,
    specs: product.specs.map(([label, value]) => ({ label, value })),
    ...overrides,
  }
}

before(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kana-api-test-'))
  db = openDatabase(path.join(tempDir, 'test.sqlite'))
  const app = createApp({ db, distDir: path.join(tempDir, 'no-dist') })
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  baseUrl = `http://127.0.0.1:${address.port}`
})

after(async () => {
  await new Promise((resolve) => server.close(resolve))
  try {
    db.close()
  } catch {
    // Sudah tertutup.
  }
  fs.rmSync(tempDir, { recursive: true, force: true })
})

test('kesehatan API, tamu, dan katalog publik', async () => {
  const guest = makeClient()
  const health = await guest.get('/api/health')
  assert.equal(health.status, 200)
  assert.equal(health.data.ok, true)

  const me = await guest.get('/api/auth/me')
  assert.equal(me.status, 200)
  assert.equal(me.data.user, null)

  const products = await guest.get('/api/products')
  assert.equal(products.status, 200)
  assert.equal(products.data.products.length, 16)
  assert.ok(products.data.products.every((product) => product.status === 'active'))

  assert.equal((await guest.get('/api/products?scope=all')).status, 401)
  assert.equal((await guest.get('/api/orders')).status, 401)
  assert.equal((await guest.post('/api/orders', orderPayload([]))).status, 401)
  assert.equal((await guest.get('/api/admin/orders')).status, 401)
  assert.equal((await guest.post('/api/admin/products', productPayload())).status, 401)
  assert.equal((await guest.get('/api/tidak-ada')).status, 404)
})

test('masuk demo, peran, dan cookie sesi HttpOnly', async () => {
  const client = makeClient()
  const wrong = await client.post('/api/auth/login', {
    email: 'admin@kana.id',
    password: 'salah-total',
  })
  assert.equal(wrong.status, 401)
  assert.match(wrong.data.error, /tidak sesuai/i)

  const login = await client.post('/api/auth/login', {
    email: 'ADMIN@kana.id',
    password: 'admin123',
  })
  assert.equal(login.status, 200)
  assert.equal(login.data.user.role, 'admin')
  assert.equal(login.data.user.email, 'admin@kana.id')
  assert.equal(login.data.user.passwordHash, undefined)
  const setCookie = login.headers.get('set-cookie') || ''
  assert.match(setCookie, /HttpOnly/i)
  assert.match(setCookie, /SameSite=Lax/i)
  assert.ok(!/admin123|passwordHash/.test(JSON.stringify(login.data)))

  const me = await client.get('/api/auth/me')
  assert.equal(me.data.user.role, 'admin')

  const user = makeClient()
  const userLogin = await user.post('/api/auth/login', {
    email: 'rani@kana.id',
    password: 'user123',
  })
  assert.equal(userLogin.status, 200)
  assert.equal(userLogin.data.user.role, 'user')
  assert.equal((await user.get('/api/products?scope=all')).status, 403)
  assert.equal((await user.get('/api/admin/orders')).status, 403)
  assert.equal((await user.post('/api/admin/catalog/reset')).status, 403)

  const logout = await user.post('/api/auth/logout')
  assert.equal(logout.status, 200)
  assert.match(logout.headers.get('set-cookie') || '', /Max-Age=0/)
  assert.equal((await user.get('/api/auth/me')).data.user, null)
})

test('pendaftaran: validasi, email unik, peran selalu user, sesi otomatis', async () => {
  const client = makeClient()
  const invalid = await client.post('/api/auth/register', {
    name: 'A',
    email: 'bukan-email',
    phone: '12',
    password: 'pendek',
    confirmPassword: 'beda',
  })
  assert.equal(invalid.status, 422)
  assert.ok(invalid.data.errors.name)
  assert.ok(invalid.data.errors.email)
  assert.ok(invalid.data.errors.phone)
  assert.ok(invalid.data.errors.password)
  assert.ok(invalid.data.errors.confirmPassword)

  const duplicate = await client.post('/api/auth/register', {
    name: 'Admin Palsu',
    email: 'admin@kana.id',
    phone: '081234567890',
    password: 'Rahasia123',
    confirmPassword: 'Rahasia123',
  })
  assert.equal(duplicate.status, 422)
  assert.match(duplicate.data.errors.email, /sudah terdaftar/i)

  const success = await client.post('/api/auth/register', {
    name: 'Pelanggan Baru',
    email: 'pelanggan.baru@example.com',
    phone: '0813-1111-2222',
    password: 'Rahasia123',
    confirmPassword: 'Rahasia123',
    role: 'admin',
  })
  assert.equal(success.status, 201)
  assert.equal(success.data.user.role, 'user')
  assert.equal(success.data.user.email, 'pelanggan.baru@example.com')
  assert.ok(success.headers.get('set-cookie'))

  const me = await client.get('/api/auth/me')
  assert.equal(me.data.user.email, 'pelanggan.baru@example.com')
  assert.equal((await client.get('/api/orders')).status, 200)
  assert.equal((await client.get('/api/admin/orders')).status, 403)
})

let admin
let user

test('admin: CRUD produk, draft, restore, dan reset katalog', async () => {
  admin = makeClient()
  assert.equal(
    (await admin.post('/api/auth/login', { email: 'admin@kana.id', password: 'admin123' }))
      .status,
    200,
  )

  const invalid = await admin.post('/api/admin/products', productPayload({ price: '1000' }))
  assert.equal(invalid.status, 422)
  assert.ok(invalid.data.errors.price)

  const draft = await admin.post(
    '/api/admin/products',
    productPayload({ name: 'Draft Rahasia KANA', status: 'draft' }),
  )
  assert.equal(draft.status, 201)
  assert.equal(draft.data.product.status, 'draft')
  const draftId = draft.data.product.id

  const publicList = await makeClient().get('/api/products')
  assert.equal(publicList.data.products.length, 16)
  assert.ok(!publicList.data.products.some((product) => product.id === draftId))

  const fullList = await admin.get('/api/products?scope=all')
  assert.equal(fullList.data.products.length, 17)
  assert.ok(fullList.data.products.some((product) => product.id === draftId))

  const created = await admin.post('/api/admin/products', productPayload())
  assert.equal(created.status, 201)
  const id = created.data.product.id
  assert.equal(created.data.product.slug, 'uji-koleksi-nusantara')

  const updated = await admin.put(
    `/api/admin/products/${id}`,
    productPayload({ name: 'Uji Koleksi Diperbarui', price: '910000', status: 'active' }),
  )
  assert.equal(updated.status, 200)
  assert.equal(updated.data.product.name, 'Uji Koleksi Diperbarui')
  assert.equal(updated.data.product.price, 910000)

  const removed = await admin.delete(`/api/admin/products/${id}`)
  assert.equal(removed.status, 200)
  assert.equal(removed.data.product.id, id)
  assert.equal((await admin.delete(`/api/admin/products/${id}`)).status, 404)

  const restored = await admin.post('/api/admin/products/restore', { product: removed.data.product })
  assert.equal(restored.status, 201)
  assert.equal(restored.data.product.name, 'Uji Koleksi Diperbarui')
  assert.equal(
    (await admin.post('/api/admin/products/restore', { product: removed.data.product })).status,
    409,
  )

  const reset = await admin.post('/api/admin/catalog/reset')
  assert.equal(reset.status, 200)
  assert.equal(reset.data.products.length, 16)
  assert.ok(!reset.data.products.some((product) => product.name === 'Draft Rahasia KANA'))
  assert.ok(!reset.data.products.some((product) => product.id === id))
})

test('user: pesanan dihitung server, stok berkurang, dan data pelanggan tervalidasi', async () => {
  user = makeClient()
  assert.equal(
    (await user.post('/api/auth/login', { email: 'rani@kana.id', password: 'user123' })).status,
    200,
  )

  const beforeProducts = (await user.get('/api/products')).data.products
  const ariaBefore = beforeProducts.find((product) => product.id === 'aria-automatic-36')
  const stockBefore = ariaBefore.stock

  const badCustomer = await user.post(
    '/api/orders',
    orderPayload([{ productId: 'aria-automatic-36', color: ariaBefore.colors[0].name, qty: 1 }], {
      customer: { email: 'salah', province: 'Atlantis', postalCode: '12' },
    }),
  )
  assert.equal(badCustomer.status, 422)
  assert.ok(badCustomer.data.errors.email)
  assert.ok(badCustomer.data.errors.province)
  assert.ok(badCustomer.data.errors.postalCode)

  const placed = await user.post(
    '/api/orders',
    orderPayload(
      [
        {
          productId: 'aria-automatic-36',
          color: ariaBefore.colors[0].name,
          qty: 2,
          price: 1,
        },
      ],
      { customer: { fullName: 'Rani Kusuma', email: 'rani@kana.id' }, isGift: true, giftNote: 'Selamat!' },
    ),
  )
  assert.equal(placed.status, 201)
  const order = placed.data.order
  assert.match(order.id, /^KN-\d{6}-\d{6}$/)
  assert.equal(order.userId, 'user-demo')
  assert.equal(order.status, 'processing')
  assert.equal(order.subtotal, ariaBefore.price * 2)
  assert.equal(order.shippingCost, 0)
  assert.equal(order.total, ariaBefore.price * 2)
  assert.equal(order.paymentId, 'qris')
  assert.equal(order.paymentLabel, 'QRIS')
  assert.equal(order.shippingLabel, 'Reguler')
  assert.equal(order.isGift, true)
  assert.equal(order.giftNote, 'Selamat!')
  assert.equal(order.items[0].price, ariaBefore.price)
  assert.equal(order.items[0].qty, 2)
  assert.equal(order.events.length, 1)
  assert.equal(order.events[0].status, 'processing')
  assert.match(order.estimatedDelivery, /^\w+, \d+ \w+ \d{4}$/)

  const afterProducts = (await user.get('/api/products')).data.products
  const ariaAfter = afterProducts.find((product) => product.id === 'aria-automatic-36')
  assert.equal(ariaAfter.stock, stockBefore - 2)

  const mine = await user.get('/api/orders')
  assert.equal(mine.status, 200)
  assert.equal(mine.data.orders.length, 1)
  assert.equal(mine.data.orders[0].id, order.id)

  const other = makeClient()
  await other.post('/api/auth/login', { email: 'pelanggan.baru@example.com', password: 'Rahasia123' })
  assert.equal((await other.get('/api/orders')).data.orders.length, 0)
  assert.equal((await other.post(`/api/orders/${order.id}/cancel`)).status, 404)
  assert.equal((await user.get('/api/admin/orders')).status, 403)
})

test('stok tidak cukup: transaksi digulung balik tanpa mengubah stok atau membuat pesanan', async () => {
  const all = (await admin.get('/api/products?scope=all')).data.products
  const target = all.find((product) => product.id === 'aria-automatic-36')
  const lowered = await admin.put(
    `/api/admin/products/${target.id}`,
    productUpdatePayload(target, { stock: '3' }),
  )
  assert.equal(lowered.status, 200)
  assert.equal(lowered.data.product.stock, 3)

  const beforeOrders = (await user.get('/api/orders')).data.orders.length
  const rejected = await user.post(
    '/api/orders',
    orderPayload([{ productId: target.id, color: target.colors[0].name, qty: 4 }]),
  )
  assert.equal(rejected.status, 409)
  assert.equal(rejected.data.code, 'INSUFFICIENT_STOCK')
  assert.match(rejected.data.error, /tidak mencukupi/i)

  const afterStock = (await user.get('/api/products')).data.products.find(
    (product) => product.id === target.id,
  )
  assert.equal(afterStock.stock, 3)
  assert.equal((await user.get('/api/orders')).data.orders.length, beforeOrders)

  // Dua varian warna berbagi stok yang sama: total 4 unit tetap harus ditolak.
  const overVariant = await user.post(
    '/api/orders',
    orderPayload([
      { productId: target.id, color: target.colors[0].name, qty: 2 },
      { productId: target.id, color: target.colors[1].name, qty: 2 },
    ]),
  )
  assert.equal(overVariant.status, 409)
  assert.equal(
    (await user.get('/api/products')).data.products.find((product) => product.id === target.id)
      .stock,
    3,
  )

  const restoredStock = await admin.put(
    `/api/admin/products/${target.id}`,
    productUpdatePayload(target, { stock: String(target.stock) }),
  )
  assert.equal(restoredStock.status, 200)
  assert.equal(restoredStock.data.product.stock, target.stock)
})

test('user membatalkan pesanan saat Diproses dan stok dikembalikan', async () => {
  const products = (await user.get('/api/products')).data.products
  const product = products.find((item) => item.id === 'sora-mini-crossbody') || products[1]
  const beforeStock = product.stock
  const placed = await user.post(
    '/api/orders',
    orderPayload([{ productId: product.id, color: product.colors[0].name, qty: 1 }], {
      shippingId: 'prioritas',
      paymentId: 'bca',
    }),
  )
  assert.equal(placed.status, 201)
  const order = placed.data.order
  assert.equal(order.shippingCost, 120000)
  assert.equal(order.total, product.price + 120000)
  assert.equal(order.paymentLabel, 'BCA Virtual Account')
  assert.equal(
    (await user.get('/api/products')).data.products.find((item) => item.id === product.id).stock,
    beforeStock - 1,
  )

  const cancelled = await user.post(`/api/orders/${order.id}/cancel`)
  assert.equal(cancelled.status, 200)
  assert.equal(cancelled.data.order.status, 'cancelled')
  assert.equal(cancelled.data.order.events.at(-1).actorRole, 'user')
  assert.equal(
    (await user.get('/api/products')).data.products.find((item) => item.id === product.id).stock,
    beforeStock,
  )
  assert.equal((await user.post(`/api/orders/${order.id}/cancel`)).status, 409)
})

test('admin: daftar semua pesanan, ringkasan, alur status, dan pembatalan mengembalikan stok', async () => {
  const listed = await admin.get('/api/admin/orders')
  assert.equal(listed.status, 200)
  assert.equal(listed.data.orders.length, 2)
  assert.equal(listed.data.summary.total, 2)
  assert.equal(listed.data.orders[0].account.email, 'rani@kana.id')
  assert.ok(listed.data.orders[0].events.length >= 1)
  assert.equal(listed.data.summary.cancelled, 1)

  const active = listed.data.orders.find((order) => order.status === 'processing')
  assert.ok(active)

  const skip = await admin.patch(`/api/admin/orders/${active.id}/status`, { status: 'shipped' })
  assert.equal(skip.status, 409)
  assert.match(skip.data.error, /tidak dapat diubah/i)

  const unknown = await admin.patch(`/api/admin/orders/${active.id}/status`, { status: 'hilang' })
  assert.equal(unknown.status, 422)

  const packed = await admin.patch(`/api/admin/orders/${active.id}/status`, { status: 'packed' })
  assert.equal(packed.status, 200)
  assert.equal(packed.data.order.status, 'packed')
  assert.equal(packed.data.order.events.at(-1).actorRole, 'admin')
  assert.equal(packed.data.order.account.email, 'rani@kana.id')

  const shipped = await admin.patch(`/api/admin/orders/${active.id}/status`, {
    status: 'shipped',
    note: 'Resi DEMO-12345',
  })
  assert.equal(shipped.status, 200)
  assert.equal(shipped.data.order.events.at(-1).note, 'Resi DEMO-12345')

  const userCancelShipped = await user.post(`/api/orders/${active.id}/cancel`)
  assert.equal(userCancelShipped.status, 409)
  assert.match(userCancelShipped.data.error, /hanya dapat dibatalkan/i)

  const completed = await admin.patch(`/api/admin/orders/${active.id}/status`, { status: 'completed' })
  assert.equal(completed.status, 200)
  assert.equal(completed.data.order.status, 'completed')
  assert.equal(
    (await admin.patch(`/api/admin/orders/${active.id}/status`, { status: 'cancelled' })).status,
    409,
  )

  const mine = await user.get('/api/orders')
  const completedForUser = mine.data.orders.find((order) => order.id === active.id)
  assert.equal(completedForUser.status, 'completed')
  assert.equal(completedForUser.events.length, 4)
  assert.equal(completedForUser.events.at(-1).note, 'Pesanan telah diterima pelanggan.')

  // Admin membatalkan pesanan berstatus Diproses → stok kembali.
  const products = (await user.get('/api/products')).data.products
  const product = products.find((item) => item.id === 'lune-classic-34') || products[2]
  const beforeStock = product.stock
  const placed = await user.post(
    '/api/orders',
    orderPayload([{ productId: product.id, color: product.colors[0].name, qty: 1 }]),
  )
  assert.equal(placed.status, 201)
  const cancelByAdmin = await admin.patch(`/api/admin/orders/${placed.data.order.id}/status`, {
    status: 'cancelled',
    note: 'Stok habis saat pemeriksaan gudang.',
  })
  assert.equal(cancelByAdmin.status, 200)
  assert.equal(cancelByAdmin.data.order.status, 'cancelled')
  assert.equal(cancelByAdmin.data.order.events.at(-1).actorRole, 'admin')
  assert.equal(cancelByAdmin.data.order.events.at(-1).note, 'Stok habis saat pemeriksaan gudang.')
  assert.equal(
    (await user.get('/api/products')).data.products.find((item) => item.id === product.id).stock,
    beforeStock,
  )
})

/* ══════════════════════════════════════════════════════════════
   Fitur lanjutan: notifikasi, daftar tunggu & pantau harga,
   Paspor Produk, profil ukuran + alamat, wishlist hadiah, lacak
   ══════════════════════════════════════════════════════════════ */

async function loginClient(email, password) {
  const client = makeClient()
  const result = await client.post('/api/auth/login', { email, password })
  assert.equal(result.status, 200, `login ${email} seharusnya berhasil`)
  return client
}

async function registerClient(name, email) {
  const client = makeClient()
  const result = await client.post('/api/auth/register', {
    name,
    email,
    phone: '0812-7000-8000',
    password: 'Rahasia123',
    confirmPassword: 'Rahasia123',
  })
  assert.equal(result.status, 201, `registrasi ${email} seharusnya berhasil`)
  return client
}

function rupiah(value) {
  return `Rp${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(value)}`
}

test('notifikasi in-app: paspor terbit, status admin, pembatalan, tandai dibaca, dan isolasi akun', async () => {
  const owner = await registerClient('Nadia Notif', 'nadia.notif@example.com')
  const other = await registerClient('Oscar Lain', 'oscar.lain@example.com')
  const guest = makeClient()

  assert.equal((await guest.get('/api/notifications')).status, 401)
  assert.equal((await guest.post('/api/notifications/read-all')).status, 401)

  const initial = await owner.get('/api/notifications')
  assert.equal(initial.status, 200)
  assert.deepEqual(initial.data.notifications, [])
  assert.equal(initial.data.unread, 0)

  const products = (await owner.get('/api/products')).data.products
  const product = [...products].sort((a, b) => b.stock - a.stock)[0]
  assert.ok(product.stock >= 3)

  // 1) Pesanan baru → notifikasi paspor produk terbit.
  const placed = await owner.post(
    '/api/orders',
    orderPayload([{ productId: product.id, color: product.colors[0].name, qty: 1 }]),
  )
  assert.equal(placed.status, 201)
  const orderId = placed.data.order.id

  let inbox = (await owner.get('/api/notifications')).data
  assert.equal(inbox.unread, 1)
  assert.equal(inbox.notifications.length, 1)
  assert.equal(inbox.notifications[0].kind, 'passport')
  assert.match(inbox.notifications[0].title, /paspor/i)
  assert.equal(inbox.notifications[0].link, '/akun?bagian=paspor')
  assert.equal(inbox.notifications[0].read, false)
  assert.equal(inbox.notifications[0].readAt, null)
  assert.ok(inbox.notifications[0].message.includes(orderId))

  // 2) Admin mengubah status → notifikasi order_status dengan catatan admin.
  const packed = await admin.patch(`/api/admin/orders/${orderId}/status`, { status: 'packed' })
  assert.equal(packed.status, 200)
  inbox = (await owner.get('/api/notifications')).data
  assert.equal(inbox.unread, 2)
  assert.equal(inbox.notifications[0].kind, 'order_status')
  assert.equal(inbox.notifications[0].title, `Pesanan ${orderId} · Dikemas`)
  assert.equal(inbox.notifications[0].link, '/akun?bagian=pesanan')
  assert.ok(inbox.notifications[0].message.includes('Status pesanan Anda kini Dikemas'))
  assert.ok(inbox.notifications[0].message.includes('Pesanan sedang dikemas oleh tim KANA.'))

  const shipped = await admin.patch(`/api/admin/orders/${orderId}/status`, {
    status: 'shipped',
    note: 'Resi UJI-7788',
  })
  assert.equal(shipped.status, 200)
  inbox = (await owner.get('/api/notifications')).data
  assert.equal(inbox.unread, 3)
  assert.equal(inbox.notifications[0].title, `Pesanan ${orderId} · Dikirim`)
  assert.ok(inbox.notifications[0].message.includes('Resi UJI-7788'))

  // 3) Tandai satu notifikasi dibaca (idempoten) + isolasi akun lain.
  const targetId = inbox.notifications[0].id
  const readOne = await owner.post(`/api/notifications/${targetId}/read`)
  assert.equal(readOne.status, 200)
  assert.equal(readOne.data.notification.id, targetId)
  assert.equal(readOne.data.notification.read, true)
  assert.ok(readOne.data.notification.readAt)
  assert.equal(readOne.data.unread, 2)
  const readAgain = await owner.post(`/api/notifications/${targetId}/read`)
  assert.equal(readAgain.status, 200)
  assert.equal(readAgain.data.unread, 2)

  assert.equal((await owner.post('/api/notifications/abc/read')).status, 404)
  assert.equal((await owner.post('/api/notifications/999999/read')).status, 404)

  const otherInbox = (await other.get('/api/notifications')).data
  assert.deepEqual(otherInbox.notifications, [])
  assert.equal(otherInbox.unread, 0)
  assert.equal((await other.post(`/api/notifications/${targetId}/read`)).status, 404)
  assert.equal((await admin.post(`/api/notifications/${targetId}/read`)).status, 404)
  const adminInbox = (await admin.get('/api/notifications')).data
  assert.ok(!adminInbox.notifications.some((item) => item.id === targetId))

  // 4) Tandai semua dibaca → unread 0; notifikasi berikutnya kembali belum dibaca.
  const readAll = await owner.post('/api/notifications/read-all')
  assert.equal(readAll.status, 200)
  assert.equal(readAll.data.unread, 0)
  inbox = (await owner.get('/api/notifications')).data
  assert.equal(inbox.unread, 0)
  assert.ok(inbox.notifications.every((item) => item.read === true && item.readAt))
  assert.equal((await owner.post('/api/notifications/read-all')).data.unread, 0)

  const completed = await admin.patch(`/api/admin/orders/${orderId}/status`, { status: 'completed' })
  assert.equal(completed.status, 200)
  inbox = (await owner.get('/api/notifications')).data
  assert.equal(inbox.unread, 1)
  assert.equal(inbox.notifications[0].title, `Pesanan ${orderId} · Selesai`)

  // 5) User membatalkan pesanan sendiri → paspor dinonaktifkan (notifikasi passport).
  const second = await owner.post(
    '/api/orders',
    orderPayload([{ productId: product.id, color: product.colors[0].name, qty: 1 }]),
  )
  assert.equal(second.status, 201)
  inbox = (await owner.get('/api/notifications')).data
  assert.equal(inbox.unread, 2)
  assert.equal(inbox.notifications[0].kind, 'passport')
  assert.ok(inbox.notifications[0].message.includes(second.data.order.id))

  const cancelOwn = await owner.post(`/api/orders/${second.data.order.id}/cancel`)
  assert.equal(cancelOwn.status, 200)
  inbox = (await owner.get('/api/notifications')).data
  assert.equal(inbox.unread, 3)
  assert.equal(inbox.notifications[0].kind, 'passport')
  assert.equal(inbox.notifications[0].title, 'Paspor produk dinonaktifkan')
  assert.equal(inbox.notifications[0].link, '/akun?bagian=paspor')
  assert.ok(inbox.notifications[0].message.includes(second.data.order.id))
  assert.ok(inbox.notifications[0].message.includes('1 paspor produk'))

  // 6) Admin membatalkan pesanan → pesan pembatalan menyebut jumlah paspor yang hangus.
  const third = await owner.post(
    '/api/orders',
    orderPayload([{ productId: product.id, color: product.colors[0].name, qty: 1 }]),
  )
  assert.equal(third.status, 201)
  const thirdId = third.data.order.id
  const cancelByAdmin = await admin.patch(`/api/admin/orders/${thirdId}/status`, {
    status: 'cancelled',
    note: 'Batal uji gudang',
  })
  assert.equal(cancelByAdmin.status, 200)
  inbox = (await owner.get('/api/notifications')).data
  assert.equal(inbox.unread, 5)
  assert.equal(inbox.notifications[0].kind, 'order_status')
  assert.equal(inbox.notifications[0].title, `Pesanan ${thirdId} dibatalkan`)
  assert.equal(inbox.notifications[0].link, '/akun?bagian=pesanan')
  assert.ok(inbox.notifications[0].message.includes('Admin membatalkan pesanan Anda'))
  assert.ok(inbox.notifications[0].message.includes('Batal uji gudang'))
  assert.ok(inbox.notifications[0].message.includes('1 paspor produk'))
  assert.ok(!inbox.notifications[0].message.includes('undefined'))
  assert.equal(JSON.stringify(inbox).includes('@'), false)
})

test('daftar tunggu restock sekali pakai & pantau harga memperbarui target', async () => {
  const watcher = await registerClient('Wulan Pantau', 'wulan.pantau@example.com')
  const guest = makeClient()

  assert.equal((await guest.get('/api/watches')).status, 401)
  assert.equal((await guest.put('/api/watches', { productId: 'x', kind: 'stock' })).status, 401)
  assert.equal((await guest.delete('/api/watches', { productId: 'x', kind: 'stock' })).status, 401)
  assert.equal((await admin.get('/api/watches')).status, 403)
  assert.equal((await admin.put('/api/watches', { productId: 'x', kind: 'stock' })).status, 403)
  assert.equal((await admin.delete('/api/watches', { productId: 'x', kind: 'stock' })).status, 403)
  assert.deepEqual((await watcher.get('/api/watches')).data.watches, [])

  const all = (await admin.get('/api/products?scope=all')).data.products
  const target = [...all]
    .filter((item) => item.status === 'active' && item.stock > 0)
    .sort((a, b) => b.stock - a.stock)[0]
  assert.ok(target)
  const originalPrice = target.price
  const originalStock = target.stock

  // Validasi dasar.
  assert.equal((await watcher.put('/api/watches', { productId: target.id, kind: 'lain' })).status, 422)
  assert.equal(
    (await watcher.put('/api/watches', { productId: 'tidak-ada', kind: 'stock' })).status,
    404,
  )
  // Stok masih tersedia → daftar tunggu restock ditolak.
  const inStock = await watcher.put('/api/watches', { productId: target.id, kind: 'stock' })
  assert.equal(inStock.status, 409)
  assert.match(inStock.data.error, /masih tersedia/i)

  // Jadikan stok habis, lalu daftar tunggu restock & pantau harga.
  const soldOut = await admin.put(
    `/api/admin/products/${target.id}`,
    productUpdatePayload(target, { stock: '0' }),
  )
  assert.equal(soldOut.status, 200)
  const soldOutProduct = soldOut.data.product
  assert.equal(soldOutProduct.stock, 0)

  const stockWatch = await watcher.put('/api/watches', { productId: target.id, kind: 'stock' })
  assert.equal(stockWatch.status, 200)
  assert.equal(stockWatch.data.watch.kind, 'stock')
  assert.equal(stockWatch.data.watch.targetPrice, null)
  assert.equal(stockWatch.data.watches.length, 1)
  // Idempoten: mendaftar dua kali tidak menggandakan baris.
  const stockAgain = await watcher.put('/api/watches', { productId: target.id, kind: 'stock' })
  assert.equal(stockAgain.data.watches.length, 1)

  // targetPrice di atas harga saat ini dibatasi ke harga saat ini.
  const priceWatch = await watcher.put('/api/watches', {
    productId: target.id,
    kind: 'price',
    targetPrice: originalPrice + 500000,
  })
  assert.equal(priceWatch.status, 200)
  assert.equal(priceWatch.data.watch.kind, 'price')
  assert.equal(priceWatch.data.watch.targetPrice, originalPrice)
  assert.equal(priceWatch.data.watches.length, 2)

  // Admin melihat jumlah pemantau di katalog lengkap & respons edit.
  const withWatchers = (await admin.get('/api/products?scope=all')).data.products.find(
    (item) => item.id === target.id,
  )
  assert.deepEqual(withWatchers.watchers, { stock: 1, price: 1 })
  const touched = await admin.put(
    `/api/admin/products/${target.id}`,
    productUpdatePayload(soldOutProduct),
  )
  assert.equal(touched.status, 200)
  assert.deepEqual(touched.data.watchers, { stock: 1, price: 1 })
  // Katalog publik tidak membocorkan jumlah pemantau.
  const publicProduct = (await guest.get('/api/products')).data.products.find(
    (item) => item.id === target.id,
  )
  assert.equal(publicProduct.watchers, undefined)

  // Restock 0 → 5 sekaligus turunkan harga di bawah target.
  const droppedPrice = originalPrice - 50000
  const restocked = await admin.put(
    `/api/admin/products/${target.id}`,
    productUpdatePayload(soldOutProduct, { stock: '5', price: String(droppedPrice) }),
  )
  assert.equal(restocked.status, 200)
  assert.equal(restocked.data.product.stock, 5)
  assert.equal(restocked.data.product.price, droppedPrice)
  assert.deepEqual(restocked.data.watchers, { stock: 0, price: 1 })

  let inbox = (await watcher.get('/api/notifications')).data
  const stockNotes = inbox.notifications.filter((item) => item.kind === 'stock_ready')
  assert.equal(stockNotes.length, 1)
  assert.ok(stockNotes[0].title.includes(target.name))
  assert.ok(stockNotes[0].title.includes('kembali tersedia'))
  assert.ok(stockNotes[0].message.includes('tersedia lagi'))
  assert.equal(stockNotes[0].link, `/product/${target.slug}`)
  assert.equal(stockNotes[0].read, false)

  let priceNotes = inbox.notifications.filter((item) => item.kind === 'price_drop')
  assert.equal(priceNotes.length, 1)
  assert.ok(priceNotes[0].title.includes('turun'))
  assert.ok(priceNotes[0].message.includes(rupiah(droppedPrice)))
  assert.ok(priceNotes[0].message.includes(rupiah(originalPrice)))
  assert.equal(priceNotes[0].link, `/product/${target.slug}`)

  // Daftar tunggu sekali pakai: watch stok terhapus setelah kabar terkirim.
  let watches = (await watcher.get('/api/watches')).data.watches
  assert.equal(watches.length, 1)
  assert.equal(watches[0].kind, 'price')
  assert.equal(watches[0].targetPrice, droppedPrice)

  // Harga turun lagi → kabar kedua; acuan target diperbarui ke harga terbaru.
  const secondPrice = originalPrice - 60000
  const droppedAgain = await admin.put(
    `/api/admin/products/${target.id}`,
    productUpdatePayload(restocked.data.product, { price: String(secondPrice) }),
  )
  assert.equal(droppedAgain.status, 200)
  assert.deepEqual(droppedAgain.data.watchers, { stock: 0, price: 1 })
  inbox = (await watcher.get('/api/notifications')).data
  priceNotes = inbox.notifications.filter((item) => item.kind === 'price_drop')
  assert.equal(priceNotes.length, 2)
  assert.ok(priceNotes[0].message.includes(rupiah(secondPrice)))
  assert.ok(priceNotes[0].message.includes(rupiah(droppedPrice)))
  watches = (await watcher.get('/api/watches')).data.watches
  assert.equal(watches[0].targetPrice, secondPrice)

  // Harga naik → tidak ada kabar tambahan dan target tidak berubah.
  const raised = await admin.put(
    `/api/admin/products/${target.id}`,
    productUpdatePayload(droppedAgain.data.product, { price: String(originalPrice) }),
  )
  assert.equal(raised.status, 200)
  priceNotes = (await watcher.get('/api/notifications')).data.notifications.filter(
    (item) => item.kind === 'price_drop',
  )
  assert.equal(priceNotes.length, 2)
  assert.equal(
    (await watcher.get('/api/watches')).data.watches[0].targetPrice,
    secondPrice,
  )

  // Siklus habis → tersedia berikutnya tidak lagi mengirim kabar stok (sekali pakai).
  const zeroAgain = await admin.put(
    `/api/admin/products/${target.id}`,
    productUpdatePayload(raised.data.product, { stock: '0' }),
  )
  assert.equal(zeroAgain.status, 200)
  const restockAgain = await admin.put(
    `/api/admin/products/${target.id}`,
    productUpdatePayload(zeroAgain.data.product, { stock: '5' }),
  )
  assert.equal(restockAgain.status, 200)
  assert.equal(
    (await watcher.get('/api/notifications')).data.notifications.filter(
      (item) => item.kind === 'stock_ready',
    ).length,
    1,
  )
  assert.equal((await watcher.get('/api/watches')).data.watches.length, 1)

  // Batalkan pantauan harga.
  const removed = await watcher.delete('/api/watches', { productId: target.id, kind: 'price' })
  assert.equal(removed.status, 200)
  assert.deepEqual(removed.data.watches, [])
  assert.deepEqual(
    (await watcher.delete('/api/watches', { productId: target.id, kind: 'price' })).data.watches,
    [],
  )
  assert.equal((await watcher.delete('/api/watches', { productId: target.id, kind: 'salah' })).status, 422)
  assert.equal((await watcher.delete('/api/watches', {})).status, 422)

  // Kembalikan produk ke kondisi semula.
  const restored = await admin.put(
    `/api/admin/products/${target.id}`,
    productUpdatePayload(restockAgain.data.product, {
      stock: String(originalStock),
      price: String(originalPrice),
    }),
  )
  assert.equal(restored.status, 200)
  assert.equal(restored.data.product.stock, originalStock)
  assert.equal(restored.data.product.price, originalPrice)
  assert.deepEqual(restored.data.watchers, { stock: 0, price: 0 })
})

test('Paspor Produk: satu per unit, unik, publik tanpa data pribadi, hangus saat batal', async () => {
  const owner = await registerClient('Dimas Paspor', 'dimas.paspor@example.com')
  const guest = makeClient()

  assert.equal((await guest.get('/api/passports')).status, 401)
  assert.equal((await admin.get('/api/passports')).status, 403)
  assert.deepEqual((await owner.get('/api/passports')).data.passports, [])

  const products = (await owner.get('/api/products')).data.products
  const watchProduct = products
    .filter((item) => item.category === 'watches' && item.stock >= 2)
    .sort((a, b) => b.stock - a.stock)[0]
  const bagProduct = products
    .filter((item) => item.category === 'bags' && item.stock >= 1)
    .sort((a, b) => b.stock - a.stock)[0]
  assert.ok(watchProduct, 'butuh produk jam dengan stok minimal 2')
  assert.ok(bagProduct, 'butuh produk tas dengan stok minimal 1')

  const placed = await owner.post(
    '/api/orders',
    orderPayload([
      { productId: watchProduct.id, color: watchProduct.colors[0].name, qty: 2 },
      { productId: bagProduct.id, color: bagProduct.colors[0].name, qty: 1 },
    ]),
  )
  assert.equal(placed.status, 201)
  const order = placed.data.order
  assert.deepEqual(order.share, { enabled: false, token: null })

  const list = await owner.get('/api/passports')
  assert.equal(list.status, 200)
  const passports = list.data.passports
  assert.equal(passports.length, 3)
  assert.equal(new Set(passports.map((item) => item.code)).size, 3)
  assert.ok(passports.every((item) => PASSPORT_PATTERN.test(item.code)))
  const watchPassports = passports.filter((item) => item.code.startsWith('KNA-W-'))
  const bagPassports = passports.filter((item) => item.code.startsWith('KNA-B-'))
  assert.equal(watchPassports.length, 2)
  assert.equal(bagPassports.length, 1)
  assert.equal(watchPassports[0].productId, watchProduct.id)
  assert.equal(watchPassports[0].color, watchProduct.colors[0].name)
  assert.equal(bagPassports[0].productId, bagProduct.id)

  const expectedKeys = [
    'care',
    'category',
    'code',
    'color',
    'createdAt',
    'image',
    'productId',
    'productName',
    'purchasedAt',
    'specs',
    'status',
    'voidReason',
    'warrantyEndsAt',
    'warrantyMonths',
  ]
  passports.forEach((passport) => {
    assert.deepEqual(Object.keys(passport).sort(), expectedKeys)
    assert.equal(passport.status, 'active')
    assert.equal(passport.voidReason, '')
    assert.ok(passport.warrantyMonths >= 12)
    assert.ok(new Date(passport.warrantyEndsAt).getTime() > new Date(passport.purchasedAt).getTime())
    assert.ok(Array.isArray(passport.specs))
    assert.equal(typeof passport.care, 'string')
  })

  // Verifikasi publik: tanpa akun, kode huruf kecil tetap dikenali, tanpa data pribadi.
  const code = watchPassports[0].code
  const publicLookup = await guest.get(`/api/passports/${code.toLowerCase()}`)
  assert.equal(publicLookup.status, 200)
  assert.equal(publicLookup.data.passport.code, code)
  assert.deepEqual(Object.keys(publicLookup.data.passport).sort(), expectedKeys)
  const publicJson = JSON.stringify(publicLookup.data)
  assert.ok(!publicJson.includes('dimas.paspor@example.com'))
  assert.ok(!publicJson.includes('Dimas Paspor'))
  assert.equal(publicJson.includes(order.id), false)

  assert.equal((await guest.get('/api/passports/KNA-W-2222-2222')).status, 404)
  assert.equal((await guest.get('/api/passports/bukan-kode')).status, 404)
  assert.equal((await guest.get('/api/passports/KNA-X-2222-2222')).status, 404)

  // Akun lain tidak melihat paspor milik pemilik.
  const other = await registerClient('Eka Lain', 'eka.lain@example.com')
  assert.deepEqual((await other.get('/api/passports')).data.passports, [])

  // Pembatalan pesanan oleh pembeli → semua paspor pesanan itu hangus.
  const cancelled = await owner.post(`/api/orders/${order.id}/cancel`)
  assert.equal(cancelled.status, 200)
  const afterCancel = (await owner.get('/api/passports')).data.passports
  assert.equal(afterCancel.length, 3)
  assert.ok(afterCancel.every((item) => item.status === 'void' && item.voidReason.length > 0))
  const voidLookup = await guest.get(`/api/passports/${code}`)
  assert.equal(voidLookup.status, 200)
  assert.equal(voidLookup.data.passport.status, 'void')
  assert.ok(voidLookup.data.passport.voidReason.length > 0)

  const inbox = (await owner.get('/api/notifications')).data
  assert.equal(inbox.notifications[0].kind, 'passport')
  assert.equal(inbox.notifications[0].title, 'Paspor produk dinonaktifkan')
  assert.ok(inbox.notifications[0].message.includes(order.id))
  assert.ok(inbox.notifications[0].message.includes('3 paspor'))

  // Stok kembali seperti sebelum pesanan.
  const afterProducts = (await guest.get('/api/products')).data.products
  assert.equal(afterProducts.find((item) => item.id === watchProduct.id).stock, watchProduct.stock)
  assert.equal(afterProducts.find((item) => item.id === bagProduct.id).stock, bagProduct.stock)
})

test('profil ukuran & alamat pengiriman tersimpan: validasi, persistensi, dan peran', async () => {
  const owner = await registerClient('Sari Profil', 'sari.profil@example.com')
  const guest = makeClient()

  assert.equal((await guest.get('/api/profile')).status, 401)
  assert.equal((await guest.put('/api/profile/sizes', { wristCm: 16 })).status, 401)
  assert.equal((await guest.put('/api/profile/address', {})).status, 401)
  assert.equal((await guest.delete('/api/profile/address')).status, 401)
  assert.equal((await admin.put('/api/profile/sizes', { wristCm: 16 })).status, 403)
  assert.equal((await admin.put('/api/profile/address', {})).status, 403)
  assert.equal((await admin.delete('/api/profile/address')).status, 403)
  assert.equal((await admin.get('/api/profile')).status, 200)

  const initial = await owner.get('/api/profile')
  assert.equal(initial.status, 200)
  assert.deepEqual(initial.data.sizes, {
    wristCm: null,
    ringSize: null,
    faceWidthMm: null,
    updatedAt: null,
  })
  assert.equal(initial.data.address.complete, false)
  assert.equal(initial.data.address.updatedAt, null)
  assert.equal(initial.data.address.fullName, '')

  // Nilai valid: koma desimal diterima, kolom kosong boleh null.
  const savedSizes = await owner.put('/api/profile/sizes', {
    wristCm: '16,5',
    ringSize: 7,
    faceWidthMm: null,
  })
  assert.equal(savedSizes.status, 200)
  assert.equal(savedSizes.data.sizes.wristCm, 16.5)
  assert.equal(savedSizes.data.sizes.ringSize, 7)
  assert.equal(savedSizes.data.sizes.faceWidthMm, null)
  assert.ok(savedSizes.data.sizes.updatedAt)

  // Batas atas/bawah diterima.
  const bounds = await owner.put('/api/profile/sizes', {
    wristCm: 24,
    ringSize: 4,
    faceWidthMm: 180,
  })
  assert.equal(bounds.status, 200)
  assert.deepEqual(
    { ...bounds.data.sizes, updatedAt: null },
    { wristCm: 24, ringSize: 4, faceWidthMm: 180, updatedAt: null },
  )

  // Di luar rentang / bukan angka → 422 dengan errors per kolom, data lama tidak berubah.
  const invalid = await owner.put('/api/profile/sizes', {
    wristCm: 30,
    ringSize: 2,
    faceWidthMm: 300,
  })
  assert.equal(invalid.status, 422)
  assert.ok(invalid.data.errors.wristCm)
  assert.ok(invalid.data.errors.ringSize)
  assert.ok(invalid.data.errors.faceWidthMm)
  const notNumber = await owner.put('/api/profile/sizes', { wristCm: 'bukan-angka' })
  assert.equal(notNumber.status, 422)
  assert.ok(notNumber.data.errors.wristCm)
  assert.equal(notNumber.data.errors.ringSize, undefined)

  const persisted = await owner.get('/api/profile')
  assert.equal(persisted.data.sizes.wristCm, 24)
  assert.equal(persisted.data.sizes.ringSize, 4)
  assert.equal(persisted.data.sizes.faceWidthMm, 180)

  // Kosongkan semua ukuran (opsional).
  const cleared = await owner.put('/api/profile/sizes', { wristCm: '', ringSize: null })
  assert.equal(cleared.status, 200)
  assert.equal(cleared.data.sizes.wristCm, null)
  assert.equal(cleared.data.sizes.ringSize, null)
  assert.equal(cleared.data.sizes.faceWidthMm, null)

  // Alamat tersimpan.
  const addressPayload = {
    fullName: 'Sari Profil',
    phone: '0812-7000-8000',
    address: 'Jl. Melati No. 7',
    city: 'Bandung',
    province: 'Jawa Barat',
    postalCode: '40115',
    email: 'diabaikan@example.com',
  }
  const savedAddress = await owner.put('/api/profile/address', addressPayload)
  assert.equal(savedAddress.status, 200)
  assert.equal(savedAddress.data.address.fullName, 'Sari Profil')
  assert.equal(savedAddress.data.address.phone, '0812-7000-8000')
  assert.equal(savedAddress.data.address.address, 'Jl. Melati No. 7')
  assert.equal(savedAddress.data.address.city, 'Bandung')
  assert.equal(savedAddress.data.address.province, 'Jawa Barat')
  assert.equal(savedAddress.data.address.postalCode, '40115')
  assert.equal(savedAddress.data.address.complete, true)
  assert.ok(savedAddress.data.address.updatedAt)
  assert.equal(savedAddress.data.address.email, undefined)

  const afterAddress = await owner.get('/api/profile')
  assert.equal(afterAddress.data.address.complete, true)
  assert.equal(afterAddress.data.address.city, 'Bandung')

  // Validasi alamat memakai aturan yang sama dengan checkout.
  const badAddress = await owner.put('/api/profile/address', {
    fullName: '',
    phone: '12',
    address: 'x',
    city: '',
    province: 'Atlantis',
    postalCode: '12',
  })
  assert.equal(badAddress.status, 422)
  assert.ok(badAddress.data.errors.fullName)
  assert.ok(badAddress.data.errors.phone)
  assert.ok(badAddress.data.errors.province)
  assert.ok(badAddress.data.errors.postalCode)

  const deleted = await owner.delete('/api/profile/address')
  assert.equal(deleted.status, 200)
  assert.equal(deleted.data.address.complete, false)
  assert.equal(deleted.data.address.fullName, '')
  assert.equal(deleted.data.address.postalCode, '')
  assert.equal((await owner.get('/api/profile')).data.address.complete, false)
  assert.equal((await owner.delete('/api/profile/address')).status, 200)
  // Ukuran tetap tersimpan setelah alamat dihapus.
  assert.equal((await owner.get('/api/profile')).data.sizes.updatedAt !== null, true)
})

test('wishlist hadiah: aktif, rotasi token, nonaktif, sanitasi item, dan halaman publik', async () => {
  const owner = await registerClient('Bima Hadiah', 'bima.hadiah@example.com')
  const guest = makeClient()

  assert.equal((await guest.get('/api/gift-wishlist')).status, 401)
  assert.equal((await guest.put('/api/gift-wishlist', { enabled: true, items: [] })).status, 401)
  assert.equal((await admin.get('/api/gift-wishlist')).status, 403)
  assert.equal((await admin.put('/api/gift-wishlist', { enabled: true, items: [] })).status, 403)

  const empty = await owner.get('/api/gift-wishlist')
  assert.equal(empty.status, 200)
  assert.deepEqual(empty.data.gift, {
    enabled: false,
    token: null,
    displayName: '',
    note: '',
    items: [],
    updatedAt: null,
  })

  const products = (await owner.get('/api/products')).data.products
  const firstId = products[0].id
  const secondId = products[1].id

  // Produk draft tidak boleh ikut tampil di wishlist hadiah.
  const draft = await admin.post(
    '/api/admin/products',
    productPayload({ name: 'Draft Hadiah Uji', status: 'draft' }),
  )
  assert.equal(draft.status, 201)
  const draftId = draft.data.product.id

  try {
    const saved = await owner.put('/api/gift-wishlist', {
      enabled: true,
      items: [firstId, secondId, draftId, 'tidak-ada', firstId, '../etc', 123, secondId],
      displayName: '  Untuk Bima  ',
      note: '  Ulang tahun Bima bulan depan  ',
    })
    assert.equal(saved.status, 200)
    const gift = saved.data.gift
    assert.equal(gift.enabled, true)
    assert.match(gift.token, /^[A-Za-z0-9_-]{16,64}$/)
    assert.equal(gift.displayName, 'Untuk Bima')
    assert.equal(gift.note, 'Ulang tahun Bima bulan depan')
    assert.deepEqual(gift.items, [firstId, secondId])
    assert.ok(gift.updatedAt)
    const token1 = gift.token

    // Halaman publik: read-only, hanya produk aktif, tanpa email pemilik.
    const publicGift = await guest.get(`/api/gift-wishlists/${token1}`)
    assert.equal(publicGift.status, 200)
    assert.equal(publicGift.data.gift.displayName, 'Untuk Bima')
    assert.equal(publicGift.data.gift.note, 'Ulang tahun Bima bulan depan')
    assert.deepEqual(
      publicGift.data.gift.items.map((item) => item.id),
      [firstId, secondId],
    )
    assert.ok(publicGift.data.gift.items.every((item) => Array.isArray(item.images) && item.price > 0))
    assert.equal('owner' in publicGift.data.gift, false)
    assert.equal('email' in publicGift.data.gift, false)
    assert.equal('userId' in publicGift.data.gift, false)
    const publicJson = JSON.stringify(publicGift.data)
    assert.ok(!publicJson.includes('bima.hadiah@example.com'))
    assert.ok(!publicJson.includes(draftId))

    // Perbarui daftar tanpa regenerate → token tetap; nama kosong memakai nama depan akun.
    const updated = await owner.put('/api/gift-wishlist', {
      enabled: true,
      items: [secondId],
      displayName: '',
      note: '',
    })
    assert.equal(updated.status, 200)
    assert.equal(updated.data.gift.token, token1)
    assert.equal(updated.data.gift.displayName, 'Bima')
    assert.deepEqual(updated.data.gift.items, [secondId])
    const updatedPublic = await guest.get(`/api/gift-wishlists/${token1}`)
    assert.equal(updatedPublic.data.gift.displayName, 'Bima')
    assert.deepEqual(
      updatedPublic.data.gift.items.map((item) => item.id),
      [secondId],
    )

    // Buat ulang tautan → token lama langsung 404.
    const rotated = await owner.put('/api/gift-wishlist', {
      enabled: true,
      items: [secondId],
      displayName: 'Bima',
      note: 'Hanya satu',
      regenerate: true,
    })
    assert.equal(rotated.status, 200)
    const token2 = rotated.data.gift.token
    assert.match(token2, /^[A-Za-z0-9_-]{16,64}$/)
    assert.notEqual(token2, token1)
    assert.equal((await guest.get(`/api/gift-wishlists/${token1}`)).status, 404)
    const rotatedPublic = await guest.get(`/api/gift-wishlists/${token2}`)
    assert.equal(rotatedPublic.status, 200)
    assert.equal(rotatedPublic.data.gift.note, 'Hanya satu')

    // Nonaktifkan → token null & tautan publik 404; daftar item tersimpan.
    const disabled = await owner.put('/api/gift-wishlist', {
      enabled: false,
      items: [secondId],
      displayName: 'Bima',
      note: 'Hanya satu',
    })
    assert.equal(disabled.status, 200)
    assert.equal(disabled.data.gift.enabled, false)
    assert.equal(disabled.data.gift.token, null)
    assert.deepEqual(disabled.data.gift.items, [secondId])
    assert.equal((await guest.get(`/api/gift-wishlists/${token2}`)).status, 404)

    // Aktifkan kembali → token baru yang berbeda dari sebelumnya.
    const reenabled = await owner.put('/api/gift-wishlist', {
      enabled: true,
      items: [secondId],
      displayName: 'Bima',
    })
    assert.equal(reenabled.status, 200)
    const token3 = reenabled.data.gift.token
    assert.match(token3, /^[A-Za-z0-9_-]{16,64}$/)
    assert.notEqual(token3, token2)
    assert.equal((await guest.get(`/api/gift-wishlists/${token3}`)).status, 200)

    // Token tidak valid / tidak ada → 404.
    assert.equal((await guest.get('/api/gift-wishlists/pendek')).status, 404)
    assert.equal((await guest.get(`/api/gift-wishlists/${'a'.repeat(24)}`)).status, 404)
    assert.equal((await guest.get('/api/gift-wishlists/..%2Fetc')).status, 404)

    // Akun lain hanya melihat wishlist-nya sendiri.
    const other = await registerClient('Eka Hadiah', 'eka.hadiah@example.com')
    const otherGift = (await other.get('/api/gift-wishlist')).data.gift
    assert.equal(otherGift.enabled, false)
    assert.equal(otherGift.token, null)
  } finally {
    await admin.delete(`/api/admin/products/${draftId}`)
  }
})

test('tautan lacak pesanan publik: aktif, rotasi, nonaktif, redaksi data, dan ringkasan admin', async () => {
  const owner = await registerClient('Citra Lacak', 'citra.lacak@example.com')
  const guest = makeClient()

  const products = (await guest.get('/api/products')).data.products
  const product = [...products].sort((a, b) => b.stock - a.stock)[0]
  const beforeStock = product.stock
  const placed = await owner.post(
    '/api/orders',
    orderPayload([{ productId: product.id, color: product.colors[0].name, qty: 1 }]),
  )
  assert.equal(placed.status, 201)
  const order = placed.data.order
  assert.deepEqual(order.share, { enabled: false, token: null })

  const mine = (await owner.get('/api/orders')).data.orders.find((item) => item.id === order.id)
  assert.deepEqual(mine.share, { enabled: false, token: null })

  // Token palsu / tidak valid → 404.
  assert.equal((await guest.get(`/api/track/${'c'.repeat(24)}`)).status, 404)
  assert.equal((await guest.get('/api/track/pendek')).status, 404)
  assert.equal((await guest.get('/api/track/..%2Fetc')).status, 404)

  // Hanya pemilik pesanan (role user) yang boleh mengatur tautan.
  assert.equal((await guest.put(`/api/orders/${order.id}/share`, { enabled: true })).status, 401)
  assert.equal((await admin.put(`/api/orders/${order.id}/share`, { enabled: true })).status, 403)
  const other = await registerClient('Farhan Lain', 'farhan.lain@example.com')
  assert.equal((await other.put(`/api/orders/${order.id}/share`, { enabled: true })).status, 404)
  assert.equal((await owner.put('/api/orders/KN-000000-000000/share', { enabled: true })).status, 404)

  // Aktifkan tautan lacak.
  const enabled = await owner.put(`/api/orders/${order.id}/share`, { enabled: true })
  assert.equal(enabled.status, 200)
  assert.equal(enabled.data.order.share.enabled, true)
  const token1 = enabled.data.order.share.token
  assert.match(token1, /^[A-Za-z0-9_-]{24}$/)
  assert.ok(!token1.includes(order.id))

  // Serialisasi user memuat share; serialisasi admin tidak.
  const mineAfter = (await owner.get('/api/orders')).data.orders.find((item) => item.id === order.id)
  assert.deepEqual(mineAfter.share, { enabled: true, token: token1 })
  const adminList = (await admin.get('/api/admin/orders')).data.orders
  const adminOrder = adminList.find((item) => item.id === order.id)
  assert.ok(adminOrder)
  assert.equal('share' in adminOrder, false)
  assert.equal('share_token' in adminOrder, false)
  assert.equal(JSON.stringify(adminOrder).includes(token1), false)
  const adminDetail = await admin.get(`/api/admin/orders/${order.id}`)
  assert.equal(adminDetail.status, 200)
  assert.equal('share' in adminDetail.data.order, false)
  assert.equal(JSON.stringify(adminDetail.data.order).includes(token1), false)

  // Halaman publik: hanya status & timeline, tanpa data pribadi/harga.
  const tracked = await guest.get(`/api/track/${token1}`)
  assert.equal(tracked.status, 200)
  const tracking = tracked.data.tracking
  assert.deepEqual(Object.keys(tracking).sort(), [
    'courier',
    'courierName',
    'createdAt',
    'estimatedDelivery',
    'orderNumber',
    'paymentStatus',
    'status',
    'statusLabel',
    'timeline',
    'trackingNumber',
    'updatedAt',
  ])
  assert.equal(tracking.trackingNumber, '')
  assert.equal(tracking.paymentStatus, 'pending')
  assert.equal(tracking.orderNumber, order.id)
  assert.equal(tracking.status, 'processing')
  assert.equal(tracking.statusLabel, 'Diproses')
  assert.equal(tracking.estimatedDelivery, order.estimatedDelivery)
  assert.deepEqual(tracking.courier, { label: order.shippingLabel, eta: order.shippingEta })
  assert.ok(tracking.createdAt)
  assert.ok(tracking.updatedAt)
  assert.equal(tracking.timeline.length, 1)
  assert.deepEqual(Object.keys(tracking.timeline[0]).sort(), [
    'createdAt',
    'label',
    'note',
    'status',
  ])
  assert.equal(tracking.timeline[0].status, 'processing')
  assert.equal(tracking.timeline[0].label, 'Diproses')
  assert.ok(tracking.timeline[0].note.length > 0)
  for (const forbidden of [
    'customer',
    'items',
    'subtotal',
    'total',
    'shippingCost',
    'paymentId',
    'paymentLabel',
    'email',
    'phone',
    'address',
    'userId',
    'account',
  ]) {
    assert.equal(forbidden in tracking, false, `field ${forbidden} tidak boleh bocor`)
  }
  const trackedJson = JSON.stringify(tracked.data)
  assert.ok(!/rani@kana\.id|Rani Kusuma|Senopati|0812-3456-7890/i.test(trackedJson))

  // Status & timeline mengikuti pemrosesan admin.
  const packed = await admin.patch(`/api/admin/orders/${order.id}/status`, { status: 'packed' })
  assert.equal(packed.status, 200)
  let live = (await guest.get(`/api/track/${token1}`)).data.tracking
  assert.equal(live.status, 'packed')
  assert.equal(live.statusLabel, 'Dikemas')
  assert.equal(live.timeline.length, 2)
  assert.equal(live.timeline.at(-1).status, 'packed')
  assert.equal(live.timeline.at(-1).label, 'Dikemas')

  const cancelled = await admin.patch(`/api/admin/orders/${order.id}/status`, {
    status: 'cancelled',
    note: 'Dibatalkan untuk uji tautan',
  })
  assert.equal(cancelled.status, 200)
  live = (await guest.get(`/api/track/${token1}`)).data.tracking
  assert.equal(live.status, 'cancelled')
  assert.equal(live.statusLabel, 'Dibatalkan')
  assert.equal(live.timeline.length, 3)
  assert.equal(live.timeline.at(-1).note, 'Dibatalkan untuk uji tautan')
  assert.equal(
    (await guest.get('/api/products')).data.products.find((item) => item.id === product.id).stock,
    beforeStock,
  )

  // Aktifkan lagi tanpa regenerate → token sama.
  const same = await owner.put(`/api/orders/${order.id}/share`, { enabled: true })
  assert.equal(same.status, 200)
  assert.equal(same.data.order.share.token, token1)

  // Buat ulang token → tautan lama 404, tautan baru memuat status terbaru.
  const rotated = await owner.put(`/api/orders/${order.id}/share`, {
    enabled: true,
    regenerate: true,
  })
  assert.equal(rotated.status, 200)
  const token2 = rotated.data.order.share.token
  assert.match(token2, /^[A-Za-z0-9_-]{24}$/)
  assert.notEqual(token2, token1)
  assert.equal((await guest.get(`/api/track/${token1}`)).status, 404)
  const rotatedTrack = await guest.get(`/api/track/${token2}`)
  assert.equal(rotatedTrack.status, 200)
  assert.equal(rotatedTrack.data.tracking.status, 'cancelled')
  assert.equal(rotatedTrack.data.tracking.timeline.length, 3)

  // Nonaktifkan → token null & tautan publik 404.
  const disabled = await owner.put(`/api/orders/${order.id}/share`, { enabled: false })
  assert.equal(disabled.status, 200)
  assert.deepEqual(disabled.data.order.share, { enabled: false, token: null })
  assert.equal((await guest.get(`/api/track/${token2}`)).status, 404)
  const mineDisabled = (await owner.get('/api/orders')).data.orders.find(
    (item) => item.id === order.id,
  )
  assert.deepEqual(mineDisabled.share, { enabled: false, token: null })

  // Ringkasan pesanan admin konsisten dengan daftar pesanan.
  const allOrders = (await admin.get('/api/admin/orders')).data
  assert.equal(allOrders.summary.total, allOrders.orders.length)
  const statusSum = ['processing', 'packed', 'shipped', 'completed', 'cancelled'].reduce(
    (sum, key) => sum + allOrders.summary[key],
    0,
  )
  assert.equal(statusSum, allOrders.summary.total)
  assert.ok(allOrders.orders.every((item) => !('share' in item)))
})

/* ══════════════════════════════════════════════════════════════
   Fitur niaga: promo, pembayaran lokal & COD, kalkulator ongkir,
   varian ukuran, ulasan pembeli, kotak keluar, resi, laporan
   ══════════════════════════════════════════════════════════════ */

async function catalogFor(client) {
  const result = await client.get('/api/products')
  assert.equal(result.status, 200)
  return result.data.products
}

function jakartaTodayKey() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${map.year}-${map.month}-${map.day}`
}

const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
const TINY_WEBP = 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA'

test('promo: mesin voucher (persen, tetap, gratis ongkir, kedaluwarsa) dan validasi resmi di server', async () => {
  // Aturan murni yang dipakai bersama oleh peramban & server.
  const percent = evaluatePromo({ code: 'kana10', subtotal: 2000000 })
  assert.equal(percent.ok, true)
  assert.equal(percent.discount, 200000)
  assert.equal(evaluatePromo({ code: 'KANA10', subtotal: 5000000 }).discount, 300000) // kena batas maksimum
  const underMin = evaluatePromo({ code: 'KANA10', subtotal: 499999 })
  assert.equal(underMin.ok, false)
  assert.match(underMin.error, /Minimal belanja/)
  assert.match(underMin.errorEn, /minimum spend/i)
  const unknown = evaluatePromo({ code: 'tidak-ada', subtotal: 2000000 })
  assert.equal(unknown.ok, false)
  assert.match(unknown.errorEn, /not found/i)
  const expired = evaluatePromo({ code: 'KANA10', subtotal: 2000000, now: new Date('2030-01-01T00:00:00Z') })
  assert.equal(expired.ok, false)
  assert.match(expired.errorEn, /expired/i)
  assert.equal(evaluatePromo({ code: 'hemat50', subtotal: 750000 }).discount, 50000)
  assert.equal(evaluatePromo({ code: 'HEMAT50', subtotal: 749999 }).ok, false)
  assert.equal(evaluatePromo({ code: 'MERDEKA17', subtotal: 1500000 }).discount, 170000) // 17% = 255rb → batas 170rb
  const freeShip = evaluatePromo({ code: 'GRATISONGKIR', subtotal: 500000, shippingCost: 42000 })
  assert.equal(freeShip.ok, true)
  assert.equal(freeShip.discount, 0)
  assert.equal(freeShip.shippingDiscount, 42000)
  const alreadyFree = evaluatePromo({ code: 'GRATISONGKIR', subtotal: 2000000, shippingCost: 0 })
  assert.equal(alreadyFree.ok, false)
  assert.match(alreadyFree.errorEn, /already free/i)
  assert.equal(new Set(PROMOS.map((promo) => promo.code)).size, PROMOS.length)

  const buyer = await registerClient('Promo Tester', 'promo.tester@example.com')
  const products = await catalogFor(buyer)
  const sora = products.find((product) => product.id === 'sora-mini-crossbody')
  const mira = products.find((product) => product.id === 'mira-round-sunglasses')
  assert.ok(sora && mira)
  const miraBefore = mira.stock
  const place = (product, extra, qty = 1) =>
    buyer.post(
      '/api/orders',
      orderPayload([{ productId: product.id, color: product.colors[0].name, qty }], extra),
    )

  // Kode tidak dikenal ditolak dengan kode error yang bisa ditangani UI.
  const invalid = await place(mira, { promoCode: 'TIDAKADA' })
  assert.equal(invalid.status, 422)
  assert.equal(invalid.data.code, 'PROMO_INVALID')
  assert.equal(invalid.data.field, 'promoCode')

  // HEMAT50 — potongan tetap; kode tidak peka huruf besar/kecil & spasi.
  const hemat = await place(mira, { promoCode: ' hemat50 ' })
  assert.equal(hemat.status, 201)
  assert.equal(hemat.data.order.promoCode, 'HEMAT50')
  assert.equal(hemat.data.order.promoLabel, 'Potongan Rp50.000')
  assert.equal(hemat.data.order.discount, 50000)
  assert.equal(hemat.data.order.shippingDiscount, 0)
  assert.equal(hemat.data.order.shippingCost, 35000) // JNE Reguler Jabodetabek
  assert.equal(hemat.data.order.total, 1450000 - 50000 + 35000)

  // MERDEKA17 — 17% dari 1,45 juta = 246.500, dibatasi Rp170.000.
  const merdeka = await place(mira, { promoCode: 'MERDEKA17' })
  assert.equal(merdeka.status, 201)
  assert.equal(merdeka.data.order.discount, 170000)
  assert.equal(merdeka.data.order.total, 1450000 - 170000 + 35000)

  // GRATISONGKIR — ongkir SiCepat menjadi Rp0, total = subtotal.
  const freeShipOrder = await place(mira, { promoCode: 'GRATISONGKIR', courier: 'sicepat' })
  assert.equal(freeShipOrder.status, 201)
  assert.equal(freeShipOrder.data.order.courier, 'sicepat')
  assert.ok(freeShipOrder.data.order.shippingCost > 0)
  assert.equal(freeShipOrder.data.order.shippingDiscount, freeShipOrder.data.order.shippingCost)
  assert.equal(freeShipOrder.data.order.discount, 0)
  assert.equal(freeShipOrder.data.order.total, 1450000)

  // KANA10 — 10% dari 2,45 juta = 245.000; Reguler sudah gratis (≥ Rp1,5 juta).
  const kana10 = await place(sora, { promoCode: 'KANA10' })
  assert.equal(kana10.status, 201)
  assert.equal(kana10.data.order.promoCode, 'KANA10')
  assert.equal(kana10.data.order.promoLabel, 'Diskon 10%')
  assert.equal(kana10.data.order.shippingCost, 0)
  assert.equal(kana10.data.order.discount, 245000)
  assert.equal(kana10.data.order.total, 2450000 - 245000)

  // GRATISONGKIR ditolak jika ongkir memang sudah gratis.
  const pointlessFreeShip = await place(sora, { promoCode: 'GRATISONGKIR' })
  assert.equal(pointlessFreeShip.status, 422)
  assert.equal(pointlessFreeShip.data.code, 'PROMO_INVALID')
  assert.match(pointlessFreeShip.data.error, /sudah gratis/)

  // Stok hanya berkurang untuk pesanan yang benar-benar dibuat.
  const miraAfter = (await catalogFor(buyer)).find((product) => product.id === 'mira-round-sunglasses')
  assert.equal(miraAfter.stock, miraBefore - 3)
})

test('COD: hanya untuk total hingga Rp5.000.000 dan tidak dapat dikonfirmasi lewat tombol lunas', async () => {
  const buyer = await registerClient('Cod Buyer', 'cod.buyer@example.com')
  const adminClient = await loginClient('admin@kana.id', 'admin123')
  const products = await catalogFor(buyer)
  const cheaper = products.find((product) => product.id === 'mira-round-sunglasses')
  const expensive = [...products]
    .filter((product) => product.stock >= 2 && product.price * 2 > 5000000)
    .sort((a, b) => b.stock - a.stock)[0]
  assert.ok(cheaper && expensive, 'perlu produk murah & produk ≥ Rp2,5 juta untuk uji COD')

  const cod = await buyer.post(
    '/api/orders',
    orderPayload([{ productId: cheaper.id, color: cheaper.colors[0].name, qty: 1 }], { paymentId: 'cod' }),
  )
  assert.equal(cod.status, 201)
  assert.equal(cod.data.order.paymentId, 'cod')
  assert.equal(cod.data.order.paymentStatus, 'cod')
  assert.equal(cod.data.order.paymentCode, '')
  assert.ok(cod.data.order.total <= 5000000)
  assert.match(cod.data.order.paymentLabel, /COD/)

  // Total di atas Rp5 juta ditolak sebelum stok diubah.
  const tooBig = await buyer.post(
    '/api/orders',
    orderPayload([{ productId: expensive.id, color: expensive.colors[0].name, qty: 2 }], { paymentId: 'cod' }),
  )
  assert.equal(tooBig.status, 422)
  assert.equal(tooBig.data.code, 'COD_UNAVAILABLE')
  assert.equal(tooBig.data.field, 'paymentId')
  assert.match(tooBig.data.error, /Rp5\.000\.000/)
  const expensiveAfter = (await catalogFor(buyer)).find((product) => product.id === expensive.id)
  assert.equal(expensiveAfter.stock, expensive.stock)

  // Admin tidak dapat menandai pesanan COD lunas lewat konfirmasi pembayaran.
  const paidCod = await adminClient.patch(`/api/admin/orders/${cod.data.order.id}/payment`, { paid: true })
  assert.equal(paidCod.status, 409)
  assert.match(paidCod.data.error, /COD/)
  const adminView = await adminClient.get(`/api/admin/orders/${cod.data.order.id}`)
  assert.equal(adminView.data.order.paymentStatus, 'cod')
  assert.equal(adminView.data.order.paidAt, null)

  // Pembayaran non-COD dengan total > Rp5 juta tetap boleh.
  const nonCod = await buyer.post(
    '/api/orders',
    orderPayload([{ productId: expensive.id, color: expensive.colors[0].name, qty: 2 }], {
      paymentId: 'qris',
    }),
  )
  assert.equal(nonCod.status, 201)
  assert.ok(nonCod.data.order.total > 5000000)
  assert.equal(nonCod.data.order.paymentStatus, 'pending')
})

test('ongkos kirim & ukuran: zona provinsi, berat paket, prioritas Jabodetabek, dan validasi ukuran', async () => {
  const buyer = await registerClient('Ongkir Buyer', 'ongkir.buyer@example.com')
  const products = await catalogFor(buyer)
  const mira = products.find((product) => product.id === 'mira-round-sunglasses')
  const sora = products.find((product) => product.id === 'sora-mini-crossbody')
  const aria = products.find((product) => product.id === 'aria-automatic-36')
  assert.ok(mira && sora && aria && sora.stock >= 5)

  const place = (product, extra, qty = 1) =>
    buyer.post(
      '/api/orders',
      orderPayload([{ productId: product.id, color: product.colors[0].name, qty, ...(extra.size ? { size: extra.size } : {}) }], extra),
    )

  // Prioritas hanya untuk Jabodetabek.
  const prioritasLuar = await place(mira, {
    shippingId: 'prioritas',
    courier: 'sicepat',
    customer: { province: 'Jawa Timur', city: 'Surabaya', postalCode: '60271' },
  })
  assert.equal(prioritasLuar.status, 422)
  assert.equal(prioritasLuar.data.code, 'SHIPPING_UNAVAILABLE')
  assert.match(prioritasLuar.data.error, /Jabodetabek/)

  const prioritasJakarta = await place(mira, { shippingId: 'prioritas', courier: 'sicepat' })
  assert.equal(prioritasJakarta.status, 201)
  assert.equal(prioritasJakarta.data.order.shippingId, 'prioritas')
  assert.equal(prioritasJakarta.data.order.shippingZone, 'jabodetabek')
  assert.equal(prioritasJakarta.data.order.courier, 'sicepat')
  assert.equal(prioritasJakarta.data.order.courierLabel, 'SiCepat')
  assert.ok(prioritasJakarta.data.order.shippingCost > 0)
  assert.match(prioritasJakarta.data.order.shippingEta, /Tiba hari ini/)
  assert.ok(prioritasJakarta.data.order.estimatedDelivery)
  assert.equal(
    prioritasJakarta.data.order.total,
    prioritasJakarta.data.order.subtotal + prioritasJakarta.data.order.shippingCost,
  )

  // Zona & pengali kurir: J&T (0,95×) Reguler ke Jawa & Bali = 42.000 × 0,95 = 39.900.
  const jawaBali = await place(mira, {
    courier: 'jnt',
    customer: { province: 'Jawa Timur', city: 'Surabaya', postalCode: '60271' },
  })
  assert.equal(jawaBali.status, 201)
  assert.equal(jawaBali.data.order.shippingZone, 'jawa-bali')
  assert.equal(jawaBali.data.order.shippingLabel, 'Reguler')
  assert.equal(jawaBali.data.order.shippingCost, 39900)
  assert.equal(jawaBali.data.order.weightGrams, 24)

  // Zona Indonesia timur lebih mahal dan memakai estimasi pengiriman zona tersebut.
  const timur = await place(mira, {
    courier: 'anteraja',
    customer: { province: 'Papua', city: 'Jayapura', postalCode: '99111' },
  })
  assert.equal(timur.status, 201)
  assert.equal(timur.data.order.shippingZone, 'indonesia-timur')
  assert.ok(timur.data.order.shippingCost > jawaBali.data.order.shippingCost)
  assert.match(timur.data.order.shippingEta, /5–8|5-8/)

  const sumatera = await place(mira, {
    customer: { province: 'Sumatera Utara', city: 'Medan', postalCode: '20111' },
  })
  assert.equal(sumatera.status, 201)
  assert.equal(sumatera.data.order.shippingZone, 'sumatera-kalimantan')

  // Berat paket: 1 tas = 310 g (1 kg); 4 tas = 1.240 g (2 kg) → tarif ekspres naik satu tingkat.
  const ekspresJatim = { shippingId: 'ekspres', customer: { province: 'Jawa Timur', city: 'Surabaya', postalCode: '60271' } }
  const satuTas = await place(sora, ekspresJatim, 1)
  const empatTas = await place(sora, ekspresJatim, 4)
  assert.equal(satuTas.status, 201)
  assert.equal(empatTas.status, 201)
  assert.equal(satuTas.data.order.weightGrams, 310)
  assert.equal(empatTas.data.order.weightGrams, 1240)
  assert.equal(satuTas.data.order.shippingCost, 85000)
  assert.equal(empatTas.data.order.shippingCost, 85000 + 22000)

  // Ukuran jam tangan wajib valid; percobaan gagal tidak mengubah stok.
  const ariaBefore = (await catalogFor(buyer)).find((product) => product.id === aria.id)
  const badSize = await place(aria, { size: '99 cm' })
  assert.equal(badSize.status, 409)
  assert.equal(badSize.data.code, 'INVALID_SIZE')
  assert.equal(badSize.data.productId, aria.id)
  assert.match(badSize.data.error, /ukuran/i)
  const ariaAfterFail = (await catalogFor(buyer)).find((product) => product.id === aria.id)
  assert.equal(ariaAfterFail.stock, ariaBefore.stock)

  const chosenSize = await place(aria, { size: '20 cm' })
  assert.equal(chosenSize.status, 201)
  assert.equal(chosenSize.data.order.items[0].size, '20 cm')
  assert.equal(chosenSize.data.order.items[0].id, aria.id)

  // Tanpa ukuran → ukuran bawaan dipilih server (bukan kosong).
  const defaultSize = await buyer.post(
    '/api/orders',
    orderPayload([{ productId: aria.id, color: aria.colors[0].name, qty: 1 }]),
  )
  assert.equal(defaultSize.status, 201)
  assert.equal(defaultSize.data.order.items[0].size, '18 cm')

  // Produk tanpa varian ukuran mengabaikan ukuran yang dikirim.
  const bagWithSize = await place(sora, { size: '18 cm' })
  assert.equal(bagWithSize.status, 201)
  assert.equal(bagWithSize.data.order.items[0].size, '')
})

test('admin: konfirmasi pembayaran simulasi, notifikasi, dan kotak keluar Email/WhatsApp', async () => {
  const buyer = await registerClient('Outbox Buyer', 'outbox.buyer@example.com')
  const adminClient = await loginClient('admin@kana.id', 'admin123')
  const guest = makeClient()
  const products = await catalogFor(buyer)
  const mira = products.find((product) => product.id === 'mira-round-sunglasses')

  const placed = await buyer.post(
    '/api/orders',
    orderPayload([{ productId: mira.id, color: mira.colors[0].name, qty: 1 }], { paymentId: 'bca' }),
  )
  assert.equal(placed.status, 201)
  const order = placed.data.order
  assert.equal(order.paymentId, 'bca')
  assert.equal(order.paymentStatus, 'pending')
  assert.match(order.paymentCode, /^\d{8,}$/) // kode VA simulasi

  // Kotak keluar berisi Email + WhatsApp simulasi, dengan versi bahasa Inggris.
  assert.equal((await guest.get('/api/outbox')).status, 401)
  const outbox1 = await buyer.get('/api/outbox')
  assert.equal(outbox1.status, 200)
  assert.equal(outbox1.data.simulated, true)
  const created = outbox1.data.messages.filter((message) => message.orderId === order.id)
  assert.equal(created.length, 2)
  assert.deepEqual(created.map((message) => message.channel).sort(), ['email', 'whatsapp'])
  for (const message of created) {
    assert.equal(message.simulated, true)
    assert.equal(message.template, 'order_created')
    assert.ok(message.subject && message.subjectEn && message.subjectEn !== message.subject)
    assert.match(message.body, /^Halo /)
    assert.match(message.bodyEn, /^Hello /)
    assert.match(message.bodyEn, /Simulation mode|Simulated WhatsApp/i)
    assert.ok(message.subjectEn.includes(order.id))
  }
  const wa = created.find((message) => message.channel === 'whatsapp')
  assert.ok(!wa.recipient.includes('0812-7000-8000'), 'nomor WhatsApp harus disamarkan')
  assert.ok(wa.recipient.includes('•'))
  assert.match(wa.bodyEn, /Payment method: BCA Virtual Account/i)

  // Hanya admin yang dapat mengonfirmasi pembayaran.
  assert.equal((await guest.patch(`/api/admin/orders/${order.id}/payment`, { paid: true })).status, 401)
  assert.equal((await buyer.patch(`/api/admin/orders/${order.id}/payment`, { paid: true })).status, 403)
  assert.equal((await adminClient.patch('/api/admin/orders/TIDAK-ADA/payment', { paid: true })).status, 404)

  const paid = await adminClient.patch(`/api/admin/orders/${order.id}/payment`, { paid: true })
  assert.equal(paid.status, 200)
  assert.equal(paid.data.order.paymentStatus, 'paid')
  assert.ok(paid.data.order.paidAt)
  const payEvent = paid.data.order.events.at(-1)
  assert.equal(payEvent.status, 'processing')
  assert.match(payEvent.note, /dikonfirmasi lunas \(simulasi\)/)

  // Notifikasi in-app + Email/WhatsApp pembayaran diterima.
  const inbox = (await buyer.get('/api/notifications')).data
  const paidNotif = inbox.notifications.find((item) => item.title === `Pembayaran pesanan ${order.id} diterima`)
  assert.ok(paidNotif, 'notifikasi pembayaran diterima harus dibuat')
  assert.ok(paidNotif.message.includes('BCA Virtual Account'))
  const outbox2 = (await buyer.get('/api/outbox')).data.messages
  const paidMessages = outbox2.filter((message) => message.orderId === order.id && message.template === 'payment_paid')
  assert.equal(paidMessages.length, 2)
  assert.deepEqual(paidMessages.map((message) => message.channel).sort(), ['email', 'whatsapp'])
  assert.ok(paidMessages.every((message) => message.subject.includes('Pembayaran')))
  assert.ok(paidMessages.every((message) => message.subjectEn.includes('Payment')))
  assert.ok(paidMessages.every((message) => message.bodyEn.includes('has been received')))

  // Idempoten: tidak bisa menandai lunas dua kali atau mengembalikan yang belum lunas.
  assert.equal((await adminClient.patch(`/api/admin/orders/${order.id}/payment`, { paid: true })).status, 409)
  const reverted = await adminClient.patch(`/api/admin/orders/${order.id}/payment`, { paid: false })
  assert.equal(reverted.status, 200)
  assert.equal(reverted.data.order.paymentStatus, 'pending')
  assert.equal(reverted.data.order.paidAt, null)
  assert.match(reverted.data.order.events.at(-1).note, /dikembalikan ke menunggu pembayaran/)
  assert.equal((await adminClient.patch(`/api/admin/orders/${order.id}/payment`, { paid: false })).status, 409)

  // Lunas kembali untuk dipakai laporan penjualan.
  const paidAgain = await adminClient.patch(`/api/admin/orders/${order.id}/payment`, { paid: true })
  assert.equal(paidAgain.status, 200)
  assert.equal(paidAgain.data.order.paymentStatus, 'paid')
})

test('resi: dibuat otomatis saat dikirim, dapat ditimpa resi kurir, dan ditolak bila tidak valid', async () => {
  const buyer = await registerClient('Resi Buyer', 'resi.buyer@example.com')
  const adminClient = await loginClient('admin@kana.id', 'admin123')
  const products = await catalogFor(buyer)
  const mira = products.find((product) => product.id === 'mira-round-sunglasses')
  const placeOrder = (courier) =>
    buyer.post(
      '/api/orders',
      orderPayload([{ productId: mira.id, color: mira.colors[0].name, qty: 1 }], { courier, paymentId: 'qris' }),
    )

  // Pesanan 1: resi otomatis mengikuti awalan kurir JNE.
  const first = (await placeOrder('jne')).data.order
  assert.equal(first.trackingNumber, '')
  assert.equal((await buyer.patch(`/api/admin/orders/${first.id}/status`, { status: 'packed' })).status, 403)
  assert.equal((await adminClient.patch(`/api/admin/orders/${first.id}/status`, { status: 'shipped' })).status, 409)

  const packed = await adminClient.patch(`/api/admin/orders/${first.id}/status`, { status: 'packed' })
  assert.equal(packed.status, 200)
  assert.equal(packed.data.order.status, 'packed')
  assert.equal(packed.data.order.trackingNumber, '')

  const shipped = await adminClient.patch(`/api/admin/orders/${first.id}/status`, { status: 'shipped' })
  assert.equal(shipped.status, 200)
  const resi = shipped.data.order.trackingNumber
  assert.match(resi, /^JNE\d{11}$/)
  assert.equal(shipped.data.order.status, 'shipped')
  assert.ok(shipped.data.order.shippedAt)
  assert.equal(shipped.data.order.events.at(-1).note, `Pesanan telah diserahkan ke kurir. Nomor resi: ${resi}.`)

  // Email & WhatsApp simulasi pengiriman memuat resi dan versi Inggris.
  const shippedMessages = (await buyer.get('/api/outbox')).data.messages.filter(
    (message) => message.orderId === first.id && message.template === 'order_shipped',
  )
  assert.equal(shippedMessages.length, 2)
  const shippedEmail = shippedMessages.find((message) => message.channel === 'email')
  assert.equal(shippedEmail.subject, `Pesanan ${first.id} dikirim · Resi ${resi} — KANA`)
  assert.equal(shippedEmail.subjectEn, `Order ${first.id} shipped · Tracking ${resi} — KANA`)
  assert.ok(shippedEmail.body.includes(`Nomor resi: ${resi}.`))
  assert.ok(shippedEmail.bodyEn.includes(`Tracking number: ${resi}.`))
  assert.ok(shippedMessages.every((message) => /simulat/i.test(message.bodyEn)))

  // Dikirim → selesai; resi tetap tersimpan; transisi mundur ditolak.
  assert.equal((await adminClient.patch(`/api/admin/orders/${first.id}/status`, { status: 'shipped' })).status, 409)
  assert.equal((await adminClient.patch(`/api/admin/orders/${first.id}/status`, { status: 'packed' })).status, 409)
  const completed = await adminClient.patch(`/api/admin/orders/${first.id}/status`, { status: 'completed' })
  assert.equal(completed.status, 200)
  assert.equal(completed.data.order.status, 'completed')
  assert.equal(completed.data.order.trackingNumber, resi)
  assert.equal((await adminClient.patch(`/api/admin/orders/${first.id}/status`, { status: 'completed' })).status, 409)

  // Pesanan 2: validasi & penimpaan resi oleh Admin (huruf kecil → kapital).
  const second = (await placeOrder('sicepat')).data.order
  assert.equal((await adminClient.patch(`/api/admin/orders/${second.id}/status`, { status: 'packed' })).status, 200)
  for (const badResi of ['!!', 'ABC', 'resi@dengan#simbol', 'A'.repeat(31)]) {
    const rejected = await adminClient.patch(`/api/admin/orders/${second.id}/status`, {
      status: 'shipped',
      trackingNumber: badResi,
    })
    assert.equal(rejected.status, 422, `resi ${JSON.stringify(badResi)} seharusnya ditolak`)
    assert.match(rejected.data.error, /Nomor resi/)
  }
  const stillPacked = (await adminClient.get(`/api/admin/orders/${second.id}`)).data.order
  assert.equal(stillPacked.status, 'packed')
  assert.equal(stillPacked.trackingNumber, '')

  const overridden = await adminClient.patch(`/api/admin/orders/${second.id}/status`, {
    status: 'shipped',
    trackingNumber: '  jne-abc12345 ',
  })
  assert.equal(overridden.status, 200)
  assert.equal(overridden.data.order.trackingNumber, 'JNE-ABC12345')
  assert.equal(overridden.data.order.events.at(-1).note, 'Pesanan telah diserahkan ke kurir. Nomor resi: JNE-ABC12345.')
  assert.ok(overridden.data.order.events.at(-1).note.length > 0)
})

test('ulasan pembeli: validasi, foto data-URL, ulasan terverifikasi, upsert satu per produk, dan hapus', async () => {
  const guest = makeClient()
  const adminClient = await loginClient('admin@kana.id', 'admin123')
  const buyer = await registerClient('Ulas Buyer', 'ulas.buyer@example.com')
  const other = await registerClient('Ulas Lain', 'ulas.lain@example.com')
  const products = await catalogFor(buyer)
  const mira = products.find((product) => product.id === 'mira-round-sunglasses')
  assert.ok(mira && mira.stock >= 1)
  const baseRating = mira.rating
  const baseReviews = mira.reviews
  const reviewUrl = `/api/products/${mira.id}/reviews`

  const expectedAverage = (ratings) => {
    const total = baseReviews + ratings.length
    const sum = ratings.reduce((acc, value) => acc + value, 0)
    return total > 0 ? Math.round(((baseRating * baseReviews + sum) / total) * 10) / 10 : 0
  }

  // Publik: daftar kosong + ringkasan rating katalog; tamu tidak bisa mengulas.
  const initial = await guest.get(reviewUrl)
  assert.equal(initial.status, 200)
  assert.deepEqual(initial.data.reviews, [])
  assert.equal(initial.data.summary.written, 0)
  assert.equal(initial.data.summary.average, baseRating)
  assert.equal(initial.data.summary.count, baseReviews)
  assert.equal(initial.data.canReview, false)
  assert.equal(initial.data.hasPurchased, false)
  assert.equal((await guest.post('/api/reviews', { productId: mira.id, rating: 5, body: 'Ulasan tamu yang cukup panjang.' })).status, 401)
  assert.equal((await adminClient.post('/api/reviews', { productId: mira.id, rating: 5, body: 'Admin tidak boleh mengulas.' })).status, 403)
  assert.equal((await buyer.delete(`/api/reviews/${mira.id}`)).status, 404)
  assert.equal((await buyer.get('/api/products/tidak-ada/reviews')).status, 404)

  // Validasi input.
  const noRating = await buyer.post('/api/reviews', { productId: mira.id, rating: 0, body: 'pendek' })
  assert.equal(noRating.status, 422)
  assert.ok(noRating.data.errors.rating)
  assert.ok(noRating.data.errors.body)
  const unknownProduct = await buyer.post('/api/reviews', { productId: 'tidak-ada', rating: 5, body: 'Produk tidak ada di katalog.' })
  assert.equal(unknownProduct.status, 404)
  const badPhotoUrl = await buyer.post('/api/reviews', {
    productId: mira.id,
    rating: 5,
    body: 'Ulasan dengan tautan foto yang bukan data URL.',
    photos: ['https://example.com/foto.jpg'],
  })
  assert.equal(badPhotoUrl.status, 422)
  assert.match(badPhotoUrl.data.errors.photos, /JPG, PNG, atau WebP/)
  const badPhotoType = await buyer.post('/api/reviews', {
    productId: mira.id,
    rating: 5,
    body: 'Ulasan dengan tipe gambar yang tidak didukung.',
    photos: ['data:image/gif;base64,R0lGODlhAQABAAAAACw='],
  })
  assert.equal(badPhotoType.status, 422)
  const wrongPhotoShape = await buyer.post('/api/reviews', {
    productId: mira.id,
    rating: 5,
    body: 'Ulasan dengan format foto yang salah.',
    photos: 'bukan-array',
  })
  assert.equal(wrongPhotoShape.status, 422)
  const tooManyPhotos = await buyer.post('/api/reviews', {
    productId: mira.id,
    rating: 5,
    body: 'Ulasan dengan empat foto sekaligus.',
    photos: [TINY_PNG, TINY_PNG, TINY_WEBP, TINY_PNG],
  })
  assert.equal(tooManyPhotos.status, 422)
  assert.match(tooManyPhotos.data.errors.photos, /Maksimal 3 foto/)
  const bigPhoto = `data:image/jpeg;base64,${Buffer.alloc(460000, 7).toString('base64')}`
  const oversized = await buyer.post('/api/reviews', {
    productId: mira.id,
    rating: 5,
    body: 'Ulasan dengan foto yang melebihi batas ukuran.',
    photos: [bigPhoto],
  })
  assert.equal(oversized.status, 422)
  assert.match(oversized.data.errors.photos, /450 KB/)

  // Pembeli yang belum membeli tetap bisa mengulas, tetapi belum "terverifikasi".
  const created = await buyer.post('/api/reviews', {
    productId: mira.id,
    rating: 4,
    title: '  Ringan   dan stylish ',
    body: 'Kacamata ini ringan dipakai seharian dan pelindung UV-nya terasa nyaman.',
    color: mira.colors[0].name,
    photos: [TINY_PNG, TINY_WEBP],
  })
  assert.equal(created.status, 201)
  assert.equal(created.data.created, true)
  assert.equal(created.data.verified, false)
  assert.equal(created.data.reviews.length, 1)
  const mine = created.data.reviews[0]
  assert.equal(mine.mine, true)
  assert.equal(mine.verified, false)
  assert.equal(mine.authorName, 'Ulas Buyer')
  assert.equal(mine.rating, 4)
  assert.equal(mine.title, 'Ringan dan stylish')
  assert.deepEqual(mine.photos, [TINY_PNG, TINY_WEBP])
  assert.equal(created.data.summary.written, 1)
  assert.equal(created.data.summary.withPhotos, 1)
  assert.equal(created.data.summary.verifiedCount, 0)
  assert.equal(created.data.summary.distribution[4], 1)
  assert.equal(created.data.canReview, true)
  assert.equal(created.data.hasPurchased, false)
  assert.equal(created.data.product.rating, expectedAverage([4]))
  assert.equal(created.data.product.reviews, baseReviews + 1)
  const catalogAfterCreate = (await catalogFor(guest)).find((product) => product.id === mira.id)
  assert.equal(catalogAfterCreate.rating, expectedAverage([4]))
  assert.equal(catalogAfterCreate.reviews, baseReviews + 1)

  // Sebelum membeli, mengirim ulang memperbarui ulasan yang sama (bukan duplikat).
  const updated = await buyer.post('/api/reviews', {
    productId: mira.id,
    rating: 5,
    title: 'Mantap',
    body: 'Setelah dipakai beberapa hari, kacamatanya tetap nyaman dan tidak longgar.',
    photos: [],
  })
  assert.equal(updated.status, 200)
  assert.equal(updated.data.created, false)
  assert.equal(updated.data.verified, false)
  assert.equal(updated.data.reviews.length, 1)
  assert.equal(updated.data.reviews[0].rating, 5)
  assert.deepEqual(updated.data.reviews[0].photos, [])
  assert.equal(updated.data.summary.distribution[4], 0)
  assert.equal(updated.data.summary.distribution[5], 1)
  assert.equal(updated.data.summary.withPhotos, 0)
  assert.equal(updated.data.product.rating, expectedAverage([5]))

  // Setelah membeli produk, ulasan yang sama otomatis menjadi terverifikasi.
  const bought = await buyer.post(
    '/api/orders',
    orderPayload([{ productId: mira.id, color: mira.colors[0].name, qty: 1 }]),
  )
  assert.equal(bought.status, 201)
  const verified = await buyer.post('/api/reviews', {
    productId: mira.id,
    rating: 3,
    title: 'Cukup',
    body: 'Pelindung UV bagus, tetapi engsel terasa sedikit lebih kaku dari perkiraan saya.',
    color: mira.colors[0].name,
  })
  assert.equal(verified.status, 200)
  assert.equal(verified.data.created, false)
  assert.equal(verified.data.verified, true)
  assert.equal(verified.data.hasPurchased, true)
  assert.equal(verified.data.reviews.length, 1)
  assert.equal(verified.data.reviews[0].verified, true)
  assert.equal(verified.data.summary.verifiedCount, 1)
  assert.equal(verified.data.product.rating, expectedAverage([3]))

  // Ulasan pembeli lain terpisah dan tidak dapat saling menghapus.
  const second = await other.post('/api/reviews', {
    productId: mira.id,
    rating: 5,
    body: 'Pengalaman belanja yang menyenangkan, pengiriman cepat dan rapi.',
  })
  assert.equal(second.status, 201)
  assert.equal(second.data.verified, false)
  assert.equal(second.data.reviews.length, 2)
  assert.equal(second.data.reviews.find((review) => review.authorName === 'Ulas Buyer').mine, false)
  assert.equal(second.data.reviews.find((review) => review.authorName === 'Ulas Lain').mine, true)
  assert.equal(second.data.product.rating, expectedAverage([3, 5]))
  assert.equal(second.data.hasPurchased, false)

  const otherList = (await buyer.get(reviewUrl)).data
  assert.equal(otherList.reviews.length, 2)
  assert.equal(otherList.reviews.filter((review) => review.mine).length, 1)

  // Hapus ulasan sendiri → rating kembali ke basis katalog.
  const removedOther = await other.delete(`/api/reviews/${mira.id}`)
  assert.equal(removedOther.status, 200)
  assert.equal(removedOther.data.deleted, true)
  assert.equal(removedOther.data.reviews.length, 1)
  assert.equal(removedOther.data.product.rating, expectedAverage([3]))

  const removedMine = await buyer.delete(`/api/reviews/${mira.id}`)
  assert.equal(removedMine.status, 200)
  assert.equal(removedMine.data.reviews.length, 0)
  assert.equal(removedMine.data.summary.written, 0)
  assert.equal(removedMine.data.summary.verifiedCount, 0)
  assert.equal(removedMine.data.product.rating, baseRating)
  assert.equal(removedMine.data.product.reviews, baseReviews)
  assert.equal((await buyer.delete(`/api/reviews/${mira.id}`)).status, 404)
  const restored = (await catalogFor(guest)).find((product) => product.id === mira.id)
  assert.equal(restored.rating, baseRating)
  assert.equal(restored.reviews, baseReviews)
})

test('laporan admin: rentang 7/14/30 hari, konsistensi dengan pesanan, dan khusus admin', async () => {
  const guest = makeClient()
  const adminClient = await loginClient('admin@kana.id', 'admin123')
  const buyer = await registerClient('Lapor Buyer', 'lapor.buyer@example.com')

  assert.equal((await guest.get('/api/admin/reports')).status, 401)
  assert.equal((await buyer.get('/api/admin/reports')).status, 403)

  const seven = await adminClient.get('/api/admin/reports?days=7')
  assert.equal(seven.status, 200)
  const report = seven.data
  assert.equal(report.rangeDays, 7)
  assert.equal(report.series.length, 7)
  assert.ok(report.generatedAt)
  assert.equal(report.series.at(-1).date, jakartaTodayKey())
  for (const point of report.series) {
    assert.match(point.date, /^\d{4}-\d{2}-\d{2}$/)
    assert.ok(point.label)
    assert.ok(point.revenue >= 0 && point.orders >= 0 && point.units >= 0)
  }
  assert.equal(
    report.series.reduce((sum, point) => sum + point.orders, 0),
    report.summary.orders,
  )
  assert.equal(
    report.series.reduce((sum, point) => sum + point.revenue, 0),
    report.summary.revenue,
  )

  // Bandingkan dengan daftar pesanan resmi admin.
  const all = (await adminClient.get('/api/admin/orders')).data.orders
  const valid = all.filter((order) => order.status !== 'cancelled')
  const cancelled = all.filter((order) => order.status === 'cancelled')
  const sum = (list, pick) => list.reduce((acc, item) => acc + pick(item), 0)

  assert.equal(report.summary.orders, valid.length)
  assert.equal(report.summary.revenue, sum(valid, (order) => order.total))
  assert.equal(report.summary.units, sum(valid, (order) => order.itemCount))
  assert.equal(report.summary.cancelledOrders, cancelled.length)
  assert.equal(report.summary.cancelledValue, sum(cancelled, (order) => order.total))
  assert.equal(
    report.summary.averageOrderValue,
    valid.length > 0 ? Math.round(report.summary.revenue / valid.length) : 0,
  )
  assert.equal(report.summary.customers, new Set(valid.map((order) => order.userId)).size)
  assert.equal(
    report.summary.totalDiscount,
    sum(valid, (order) => order.discount + order.shippingDiscount),
  )
  assert.equal(
    report.summary.pendingPaymentOrders,
    valid.filter((order) => order.paymentId !== 'cod' && order.paymentStatus !== 'paid').length,
  )
  assert.equal(
    report.summary.freeShippingOrders,
    valid.filter((order) => order.shippingCost === 0).length,
  )
  for (const status of ['processing', 'packed', 'shipped', 'completed', 'cancelled']) {
    assert.equal(
      report.statusBreakdown[status],
      all.filter((order) => order.status === status).length,
      `statusBreakdown.${status}`,
    )
  }
  assert.equal(
    Object.values(report.statusBreakdown).reduce((acc, value) => acc + value, 0),
    all.length,
  )

  // Rincian pembayaran, promo, dan produk terlaris.
  assert.equal(sum(report.paymentBreakdown, (entry) => entry.orders), valid.length)
  assert.equal(sum(report.paymentBreakdown, (entry) => entry.revenue), report.summary.revenue)
  assert.ok(report.paymentBreakdown.every((entry) => entry.id && entry.label && entry.orders > 0))
  const kana10 = report.promos.find((entry) => entry.code === 'KANA10')
  assert.ok(kana10, 'KANA10 harus tercatat di laporan promo')
  assert.ok(kana10.uses >= 1 && kana10.discount > 0 && kana10.revenue > 0)
  assert.ok(kana10.label)
  assert.ok(report.promos.some((entry) => entry.code === 'GRATISONGKIR' && entry.uses >= 1))
  assert.ok(report.topProducts.length > 0 && report.topProducts.length <= 6)
  for (let index = 1; index < report.topProducts.length; index += 1) {
    assert.ok(report.topProducts[index - 1].revenue >= report.topProducts[index].revenue)
  }
  assert.ok(report.topProducts.every((entry) => entry.productId && entry.name && entry.units > 0))

  // Kesehatan stok dihitung dari katalog aktif saat ini.
  const catalog = (await adminClient.get('/api/products?scope=all')).data.products
  const active = catalog.filter((product) => product.status === 'active')
  assert.equal(report.summary.activeProducts, active.length)
  assert.equal(report.summary.draftProducts, catalog.length - active.length)
  assert.equal(report.summary.outOfStock, active.filter((product) => product.stock <= 0).length)
  assert.equal(
    report.summary.lowStock,
    active.filter((product) => product.stock > 0 && product.stock <= 5).length,
  )
  assert.equal(
    report.summary.inventoryValue,
    sum(active, (product) => product.price * Math.max(0, product.stock)),
  )
  assert.equal(report.summary.totalCatalogUnits, sum(active, (product) => Math.max(0, product.stock)))
  assert.ok(report.lowStock.length <= 8)
  assert.ok(report.lowStock.every((product) => product.stock <= 5))
  for (let index = 1; index < report.lowStock.length; index += 1) {
    assert.ok(report.lowStock[index - 1].stock <= report.lowStock[index].stock)
  }

  // Rentang lain & nilai tidak dikenal.
  const thirty = (await adminClient.get('/api/admin/reports?days=30')).data
  assert.equal(thirty.rangeDays, 30)
  assert.equal(thirty.series.length, 30)
  assert.equal(thirty.summary.orders, report.summary.orders)
  const fourteen = (await adminClient.get('/api/admin/reports?days=14')).data
  assert.equal(fourteen.rangeDays, 14)
  assert.equal(fourteen.series.length, 14)
  const fallback = (await adminClient.get('/api/admin/reports?days=999')).data
  assert.equal(fallback.rangeDays, 14)
  assert.equal(fallback.series.length, 14)

  // Laporan agregat tidak membocorkan email atau data pribadi pembeli.
  assert.ok(!JSON.stringify(report).includes('@'))
})
