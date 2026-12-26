import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { createApp } from './app.js'
import { openDatabase } from './db.js'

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
    delete: (urlPath) => request(urlPath, { method: 'DELETE' }),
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
    paymentId: extra.paymentId || 'qris',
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
