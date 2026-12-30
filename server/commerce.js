/* Modul niaga KANA: promo, pembayaran lokal (kode simulasi), nomor resi,
   ulasan pembeli, kotak keluar Email/WhatsApp simulasi, dan laporan penjualan.
   Semua fungsi hanya berbicara dengan database SQLite yang diberikan. */
import { randomInt } from 'node:crypto'
import { getProduct, listProducts, updateProductRow } from './db.js'
import { STATUS_LABELS, formatRupiah } from './features.js'
import {
  PAYMENT_METHODS,
  SHIPPING_COURIERS,
} from '../src/data/content.js'
import { getPaymentMethod, getCourier, getShippingEta, getShippingOption } from '../src/data/shipping.js'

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

const digits = (count) => Array.from({ length: count }, () => randomInt(0, 10)).join('')

/* ── Kode pembayaran & nomor resi (simulasi) ─────────────────── */

export function generatePaymentCode(db, paymentId, orderId) {
  const method = getPaymentMethod(paymentId)
  if (!method || !method.codePrefix) return ''
  const exists = db.prepare('SELECT 1 FROM orders WHERE payment_code = ?')
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let code = ''
    if (method.group === 'va') code = `${method.codePrefix}${digits(12)}`
    else if (method.group === 'ewallet') code = `${method.codePrefix}-${digits(6)}`
    else return ''
    if (!exists.get(code)) return code
  }
  return `${method.codePrefix}-${Date.now().toString().slice(-8)}`
}

export function generateTrackingNumber(db, courierId, orderId) {
  const courier = getCourier(courierId) || getCourier('jne')
  const prefix = courier?.trackingPrefix || 'KNA'
  const exists = db.prepare('SELECT 1 FROM orders WHERE tracking_number = ?')
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const code = `${prefix}${digits(11)}`
    if (!exists.get(code)) return code
  }
  return `${prefix}${Date.now().toString().slice(-10)}`
}

export function normalizeTrackingNumber(value) {
  const text = String(value || '').trim().toUpperCase().replace(/\s+/g, '')
  if (!text) return ''
  return /^[A-Z0-9-]{6,30}$/.test(text) ? text : ''
}

/* ── Kotak keluar Email & WhatsApp (simulasi) ─────────────────── */

export function serializeOutboxRow(row) {
  return {
    id: Number(row.id),
    channel: row.channel,
    template: row.template,
    subject: row.subject,
    subjectEn: row.subject_en || '',
    body: row.body,
    bodyEn: row.body_en || '',
    recipient: row.recipient,
    orderId: row.order_id || '',
    status: row.status || 'sent',
    simulated: true,
    createdAt: row.created_at,
  }
}

export function listOutboxForUser(db, userId, limit = 40) {
  return db
    .prepare('SELECT * FROM message_outbox WHERE user_id = ? ORDER BY id DESC LIMIT ?')
    .all(userId, limit)
    .map(serializeOutboxRow)
}

export function queueOutbox(db, entry) {
  const createdAt = entry.createdAt || nowIso()
  db.prepare(
    `INSERT INTO message_outbox (user_id, order_id, channel, template, recipient, subject, subject_en, body, body_en, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'simulated', ?)`,
  ).run(
    entry.userId,
    entry.orderId || '',
    entry.channel,
    entry.template || '',
    entry.recipient || '',
    entry.subject,
    entry.subjectEn || '',
    entry.body,
    entry.bodyEn || '',
    createdAt,
  )
}

function maskPhone(phone) {
  const value = String(phone || '').trim()
  if (value.length < 6) return value
  return `${value.slice(0, 4)}••••${value.slice(-3)}`
}

const OUTBOX_STATUS_LABELS_EN = {
  processing: 'Processing',
  packed: 'Packed',
  shipped: 'Shipped',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

const OUTBOX_NOTE_LABELS_EN = {
  'Pesanan diterima dan menunggu diproses.': 'Order received and waiting to be processed.',
  'Pesanan sedang dikemas oleh tim KANA.': 'The order is being packed by the KANA team.',
  'Pesanan telah diserahkan ke kurir.': 'The order has been handed to the courier.',
  'Pesanan telah diterima pelanggan.': 'The order has been received by the customer.',
  'Pesanan dibatalkan; stok produk dikembalikan.': 'Order cancelled; product stock was restored.',
  'Dibatalkan oleh pembeli.': 'Cancelled by the buyer.',
  'Pesanan dibatalkan oleh pembeli; stok produk dikembalikan.':
    'Order cancelled by the buyer; product stock was restored.',
}

const OUTBOX_MONTHS = {
  Januari: 1,
  Februari: 2,
  Maret: 3,
  April: 4,
  Mei: 5,
  Juni: 6,
  Juli: 7,
  Agustus: 8,
  September: 9,
  Oktober: 10,
  November: 11,
  Desember: 12,
}

function localizeDeliveryDateEn(value) {
  const match = /^\w+,?\s+(\d{1,2})\s+(\w+)\s+(\d{4})$/.exec(String(value || '').trim())
  if (!match || !OUTBOX_MONTHS[match[2]]) return value || ''
  const date = new Date(Date.UTC(Number(match[3]), OUTBOX_MONTHS[match[2]] - 1, Number(match[1])))
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

function orderItemsSummary(items, lang = 'id') {
  const list = Array.isArray(items) ? items : []
  const head = list
    .slice(0, 3)
    .map((item) => `${item.name}${item.size ? ` (${item.size})` : ''} ×${item.qty}`)
    .join(', ')
  const more = lang === 'en' ? 'other products' : 'produk lain'
  return list.length > 3 ? `${head}, +${list.length - 3} ${more}` : head
}

function paymentSentence(order, payment, lang = 'id') {
  const code = order.payment_code || ''
  const method = getPaymentMethod(order.payment_id)
  if (lang === 'en') {
    const label = method?.labelEn || order.payment_label || order.payment_id
    if (order.payment_id === 'cod') {
      return `Payment method: ${label}. Prepare cash ${formatRupiah(order.total)} when the courier arrives.`
    }
    const codeText = code ? ` Payment code: ${code}.` : ''
    if (order.payment_id === 'qris') {
      return `Payment method: ${label} (scan the QR code on the order page).${codeText}`
    }
    return `Payment method: ${label}.${codeText}`
  }
  const label = order.payment_label || payment?.label || order.payment_id
  if (order.payment_id === 'cod') {
    return `Metode pembayaran: ${label}. Siapkan uang tunai ${formatRupiah(order.total)} saat kurir tiba.`
  }
  const codeText = code ? ` Nomor pembayaran: ${code}.` : ''
  if (order.payment_id === 'qris') {
    return `Metode pembayaran: ${label} (pindai kode QR di halaman pesanan).${codeText}`
  }
  if (order.payment_id === 'card') {
    return `Metode pembayaran: ${label}.${codeText}`
  }
  return `Metode pembayaran: ${label}.${codeText}`
}

function shippingSentence(order, lang = 'id') {
  if (lang === 'en') {
    const courier = order.courier_label || getCourier(order.courier)?.label || 'Courier'
    const option = getShippingOption(order.shipping_id)
    const labelEn = option?.labelEn || order.shipping_label
    const etaEn = getShippingEta(option, order.shipping_zone, 'en') || order.shipping_eta
    const resi = order.tracking_number ? ` Tracking number: ${order.tracking_number}.` : ''
    return `Shipping: ${courier} ${labelEn} (${etaEn}).${resi} Estimated arrival: ${localizeDeliveryDateEn(order.estimated_delivery)}.`
  }
  const courier = order.courier_label || getCourier(order.courier)?.label || 'Kurir'
  const resi = order.tracking_number ? ` Nomor resi: ${order.tracking_number}.` : ''
  return `Pengiriman: ${courier} ${order.shipping_label} (${order.shipping_eta}).${resi} Estimasi tiba: ${order.estimated_delivery}.`
}

/** Email + WhatsApp simulasi untuk pesanan yang baru dibuat. */
export function queueOrderCreatedMessages(db, { userId, customer, orderRow, createdAt }) {
  if (!orderRow) return
  const items = parseJson(orderRow.items_json, [])
  const itemsText = orderItemsSummary(items)
  const itemsTextEn = orderItemsSummary(items, 'en')
  const firstName = String(customer?.fullName || 'Sahabat Kana').split(/\s+/)[0]
  const email = customer?.email || ''
  const phone = customer?.phone || ''
  const totalsLine = `Subtotal: ${formatRupiah(orderRow.subtotal)}. Diskon: ${formatRupiah((orderRow.discount || 0) + (orderRow.shipping_discount || 0))}. Ongkos kirim: ${formatRupiah(orderRow.shipping_cost)}. Total: ${formatRupiah(orderRow.total)}.`
  const totalsLineEn = `Subtotal: ${formatRupiah(orderRow.subtotal)}. Discount: ${formatRupiah((orderRow.discount || 0) + (orderRow.shipping_discount || 0))}. Shipping: ${formatRupiah(orderRow.shipping_cost)}. Total: ${formatRupiah(orderRow.total)}.`

  if (email) {
    queueOutbox(db, {
      userId,
      orderId: orderRow.id,
      channel: 'email',
      template: 'order_created',
      recipient: email,
      subject: `Pesanan ${orderRow.id} diterima — KANA`,
      subjectEn: `Order ${orderRow.id} received — KANA`,
      body: [
        `Halo ${firstName},`,
        ``,
        `Terima kasih telah berbelanja di KANA. Pesanan ${orderRow.id} sudah kami terima dan sedang diproses.`,
        ``,
        `Item: ${itemsText}.`,
        totalsLine,
        paymentSentence(orderRow, null),
        shippingSentence(orderRow),
        ``,
        `Lacak status pesanan kapan saja di halaman Akun Saya → Pesanan.`,
        `Email ini dibuat otomatis dalam mode simulasi — tidak ada pesan nyata yang dikirim.`,
        ``,
        `Salam hangat,`,
        `KANA — Atelier Aksesori`,
      ].join('\n'),
      bodyEn: [
        `Hello ${firstName},`,
        ``,
        `Thank you for shopping at KANA. Your order ${orderRow.id} has been received and is being processed.`,
        ``,
        `Items: ${itemsTextEn}.`,
        totalsLineEn,
        paymentSentence(orderRow, null, 'en'),
        shippingSentence(orderRow, 'en'),
        ``,
        `Track your order status anytime on the My Account → Orders page.`,
        `This email is generated automatically in simulation mode — no real message was sent.`,
        ``,
        `Warm regards,`,
        `KANA — Atelier Aksesori`,
      ].join('\n'),
      createdAt,
    })
  }

  if (phone) {
    const payLabelEn = getPaymentMethod(orderRow.payment_id)?.labelEn || orderRow.payment_label
    queueOutbox(db, {
      userId,
      orderId: orderRow.id,
      channel: 'whatsapp',
      template: 'order_created',
      recipient: maskPhone(phone),
      subject: `WhatsApp · Pesanan ${orderRow.id} diterima`,
      subjectEn: `WhatsApp · Order ${orderRow.id} received`,
      body: `Halo ${firstName}, pesanan ${orderRow.id} di KANA sudah kami terima. Total ${formatRupiah(orderRow.total)} (${orderRow.payment_label}). ${paymentSentence(orderRow, null)} ${shippingSentence(orderRow)} Balas pesan ini bila ada pertanyaan. (Simulasi WhatsApp — tidak ada pesan nyata yang dikirim.)`,
      bodyEn: `Hello ${firstName}, we have received your order ${orderRow.id} at KANA. Total ${formatRupiah(orderRow.total)} (${payLabelEn}). ${paymentSentence(orderRow, null, 'en')} ${shippingSentence(orderRow, 'en')} Reply to this message if you have any questions. (Simulated WhatsApp — no real message was sent.)`,
      createdAt,
    })
  }
}

export function queuePaymentPaidMessages(db, { userId, orderRow, createdAt }) {
  if (!orderRow) return
  const items = parseJson(orderRow.items_json, [])
  const customer = parseJson(orderRow.customer_json, {})
  const firstName = String(customer.fullName || 'Sahabat Kana').split(/\s+/)[0]
  const payLabelEn = getPaymentMethod(orderRow.payment_id)?.labelEn || orderRow.payment_label
  const summary = `Pembayaran pesanan ${orderRow.id} sebesar ${formatRupiah(orderRow.total)} via ${orderRow.payment_label} sudah kami terima. Pesanan segera kami kemas.`
  const summaryEn = `Payment for order ${orderRow.id} of ${formatRupiah(orderRow.total)} via ${payLabelEn} has been received. We will pack your order shortly.`
  if (customer.email) {
    queueOutbox(db, {
      userId,
      orderId: orderRow.id,
      channel: 'email',
      template: 'payment_paid',
      recipient: customer.email,
      subject: `Pembayaran pesanan ${orderRow.id} diterima — KANA`,
      subjectEn: `Payment for order ${orderRow.id} received — KANA`,
      body: [
        `Halo ${firstName},`,
        ``,
        summary,
        ``,
        `Item: ${orderItemsSummary(items)}.`,
        `Total dibayar: ${formatRupiah(orderRow.total)}.`,
        ``,
        `Simulasi: status pembayaran diperbarui oleh Admin tanpa transaksi nyata.`,
        ``,
        `Salam hangat,`,
        `KANA — Atelier Aksesori`,
      ].join('\n'),
      bodyEn: [
        `Hello ${firstName},`,
        ``,
        summaryEn,
        ``,
        `Items: ${orderItemsSummary(items, 'en')}.`,
        `Total paid: ${formatRupiah(orderRow.total)}.`,
        ``,
        `Simulation: the payment status was updated by an Admin without any real transaction.`,
        ``,
        `Warm regards,`,
        `KANA — Atelier Aksesori`,
      ].join('\n'),
      createdAt,
    })
  }
  if (customer.phone) {
    queueOutbox(db, {
      userId,
      orderId: orderRow.id,
      channel: 'whatsapp',
      template: 'payment_paid',
      recipient: maskPhone(customer.phone),
      subject: `WhatsApp · Pembayaran ${orderRow.id} diterima`,
      subjectEn: `WhatsApp · Payment ${orderRow.id} received`,
      body: `Halo ${firstName}, ${summary} Terima kasih! (Simulasi WhatsApp — tidak ada pesan nyata yang dikirim.)`,
      bodyEn: `Hello ${firstName}, ${summaryEn} Thank you! (Simulated WhatsApp — no real message was sent.)`,
      createdAt,
    })
  }
}

/** Email + WhatsApp simulasi untuk perubahan status oleh Admin atau pembatalan oleh pembeli. */
export function queueStatusMessages(db, { userId, orderRow, status, note = '', createdAt }) {
  if (!orderRow) return
  const customer = parseJson(orderRow.customer_json, {})
  const firstName = String(customer.fullName || 'Sahabat Kana').split(/\s+/)[0]
  const label = STATUS_LABELS[status] || status
  const labelEn = OUTBOX_STATUS_LABELS_EN[status] || status
  const items = parseJson(orderRow.items_json, [])
  let subject = `Pesanan ${orderRow.id} · ${label} — KANA`
  let subjectEn = `Order ${orderRow.id} · ${labelEn} — KANA`
  let line = `Status pesanan ${orderRow.id} kini ${label}.`
  let lineEn = `Your order ${orderRow.id} is now ${labelEn}.`

  if (status === 'packed') {
    line = `Pesanan ${orderRow.id} sedang dikemas oleh tim KANA dan akan segera diserahkan ke kurir.`
    lineEn = `Order ${orderRow.id} is being packed by the KANA team and will be handed to the courier shortly.`
  } else if (status === 'shipped') {
    const courier = orderRow.courier_label || getCourier(orderRow.courier)?.label || 'kurir'
    const option = getShippingOption(orderRow.shipping_id)
    const shippingLabelEn = option?.labelEn || orderRow.shipping_label
    subject = `Pesanan ${orderRow.id} dikirim · Resi ${orderRow.tracking_number || '-'} — KANA`
    subjectEn = `Order ${orderRow.id} shipped · Tracking ${orderRow.tracking_number || '-'} — KANA`
    line = `Pesanan ${orderRow.id} sudah diserahkan ke ${courier} ${orderRow.shipping_label}. Nomor resi: ${orderRow.tracking_number || '-'}. Estimasi tiba: ${orderRow.estimated_delivery}.`
    lineEn = `Order ${orderRow.id} has been handed to ${courier} ${shippingLabelEn}. Tracking number: ${orderRow.tracking_number || '-'}. Estimated arrival: ${localizeDeliveryDateEn(orderRow.estimated_delivery)}.`
  } else if (status === 'completed') {
    line = `Pesanan ${orderRow.id} telah selesai dan diterima. Terima kasih telah berbelanja di KANA — paspor produk digital Anda tetap tersimpan di Akun Saya.`
    lineEn = `Order ${orderRow.id} has been completed and delivered. Thank you for shopping at KANA — your digital product passports remain saved in My Account.`
  } else if (status === 'cancelled') {
    subject = `Pesanan ${orderRow.id} dibatalkan — KANA`
    subjectEn = `Order ${orderRow.id} cancelled — KANA`
    line = `Pesanan ${orderRow.id} dibatalkan. Stok produk telah dikembalikan dan paspor produk terkait dinonaktifkan.`
    lineEn = `Order ${orderRow.id} has been cancelled. Product stock has been restored and related product passports have been deactivated.`
  }
  const detail = note ? ` Catatan: ${note}` : ''
  const detailEn = note ? ` Note: ${OUTBOX_NOTE_LABELS_EN[note] || note}` : ''

  if (customer.email) {
    queueOutbox(db, {
      userId,
      orderId: orderRow.id,
      channel: 'email',
      template: `order_${status}`,
      recipient: customer.email,
      subject,
      subjectEn,
      body: [
        `Halo ${firstName},`,
        ``,
        line + detail,
        ...(status === 'shipped' ? [orderItemsSummary(items), `Total pesanan: ${formatRupiah(orderRow.total)}.`] : []),
        ``,
        `Anda dapat memantau pesanan di halaman Akun Saya → Pesanan.`,
        `Email ini bagian dari simulasi — tidak ada pesan nyata yang dikirim.`,
        ``,
        `Salam hangat,`,
        `KANA — Atelier Aksesori`,
      ].join('\n'),
      bodyEn: [
        `Hello ${firstName},`,
        ``,
        lineEn + detailEn,
        ...(status === 'shipped'
          ? [orderItemsSummary(items, 'en'), `Order total: ${formatRupiah(orderRow.total)}.`]
          : []),
        ``,
        `You can track your order on the My Account → Orders page.`,
        `This email is part of the simulation — no real message was sent.`,
        ``,
        `Warm regards,`,
        `KANA — Atelier Aksesori`,
      ].join('\n'),
      createdAt,
    })
  }
  if (customer.phone) {
    queueOutbox(db, {
      userId,
      orderId: orderRow.id,
      channel: 'whatsapp',
      template: `order_${status}`,
      recipient: maskPhone(customer.phone),
      subject: `WhatsApp · Pesanan ${orderRow.id} ${label.toLowerCase()}`,
      subjectEn: `WhatsApp · Order ${orderRow.id} ${labelEn.toLowerCase()}`,
      body: `Halo ${firstName}, ${line}${detail} (Simulasi WhatsApp — tidak ada pesan nyata yang dikirim.)`,
      bodyEn: `Hello ${firstName}, ${lineEn}${detailEn} (Simulated WhatsApp — no real message was sent.)`,
      createdAt,
    })
  }
}

/* ── Ulasan pembeli ──────────────────────────────────────────── */

const PHOTO_PATTERN = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/
export const MAX_REVIEW_PHOTOS = 3
export const MAX_REVIEW_PHOTO_BYTES = 450000
export const MAX_REVIEW_PHOTOS_TOTAL_BYTES = 950000

function decodedBase64Bytes(base64) {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0
  return Math.floor((base64.length * 3) / 4) - padding
}

export function sanitizeReviewPhotos(rawPhotos) {
  if (rawPhotos === undefined || rawPhotos === null) return { photos: [], error: '' }
  if (!Array.isArray(rawPhotos)) return { photos: [], error: 'Format foto ulasan tidak dikenali.' }
  if (rawPhotos.length > MAX_REVIEW_PHOTOS) {
    return { photos: [], error: `Maksimal ${MAX_REVIEW_PHOTOS} foto per ulasan.` }
  }
  const photos = []
  let total = 0
  for (let index = 0; index < rawPhotos.length; index += 1) {
    const raw = rawPhotos[index]
    if (typeof raw !== 'string') return { photos: [], error: 'Format foto ulasan tidak dikenali.' }
    const match = PHOTO_PATTERN.exec(raw.trim())
    if (!match) {
      return { photos: [], error: 'Foto harus berupa gambar JPG, PNG, atau WebP yang valid.' }
    }
    const bytes = decodedBase64Bytes(match[2])
    if (bytes > MAX_REVIEW_PHOTO_BYTES) {
      return { photos: [], error: `Ukuran tiap foto maksimal ${Math.round(MAX_REVIEW_PHOTO_BYTES / 1000)} KB.` }
    }
    total += bytes
    if (total > MAX_REVIEW_PHOTOS_TOTAL_BYTES) {
      return { photos: [], error: 'Total ukuran foto ulasan terlalu besar. Kurangi atau perkecil foto.' }
    }
    photos.push(raw.trim())
  }
  return { photos, error: '' }
}

export function hasPurchasedProduct(db, userId, productId) {
  const rows = db.prepare('SELECT status, items_json FROM orders WHERE user_id = ?').all(userId)
  return rows.some((row) => {
    if (row.status === 'cancelled') return false
    const items = parseJson(row.items_json, [])
    return Array.isArray(items) && items.some((item) => (item.id ?? item.productId) === productId)
  })
}

export function serializeReview(row, userId = null) {
  return {
    id: Number(row.id),
    productId: row.product_id,
    authorName: row.author_name || 'Pembeli KANA',
    rating: Number(row.rating) || 0,
    title: row.title || '',
    body: row.body || '',
    color: row.color || '',
    size: row.size || '',
    photos: parseJson(row.photos_json, []),
    verified: Boolean(row.verified),
    mine: Boolean(userId && row.user_id === userId),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function readReviewRows(db, productId) {
  return db
    .prepare(
      `SELECT r.*, u.name AS author_name
       FROM product_reviews r JOIN users u ON u.id = r.user_id
       WHERE r.product_id = ?
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT 60`,
    )
    .all(productId)
}

/** Ringkasan rating: ulasan tertulis terbaru + rating kolektif katalog (basis awal). */
export function getReviewSummary(db, productId) {
  const rows = db.prepare('SELECT rating, verified, photos_json FROM product_reviews WHERE product_id = ?').all(productId)
  const product = getProduct(db, productId)
  const written = rows.length
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  let verifiedCount = 0
  let withPhotos = 0
  rows.forEach((row) => {
    const value = Math.min(5, Math.max(1, Number(row.rating) || 0))
    distribution[value] += 1
    if (row.verified) verifiedCount += 1
    if (parseJson(row.photos_json, []).length > 0) withPhotos += 1
  })
  return {
    average: product ? Number(product.rating) || 0 : 0,
    count: product ? Number(product.reviews) || 0 : written,
    written,
    distribution,
    verifiedCount,
    withPhotos,
  }
}

export function listReviewsForProduct(db, productId, userId = null) {
  const rows = readReviewRows(db, productId)
  return {
    reviews: rows.map((row) => serializeReview(row, userId)),
    summary: getReviewSummary(db, productId),
  }
}

/** Menyelaraskan rating & jumlah ulasan katalog dengan ulasan pembeli yang tersimpan. */
export function recalculateProductRating(db, productId) {
  const product = getProduct(db, productId)
  if (!product) return
  let stats = db.prepare('SELECT * FROM product_review_stats WHERE product_id = ?').get(productId)
  if (!stats) {
    // Simpan rating awal katalog sekali saja sebagai basis, agar tidak terhitung berulang.
    db.prepare(
      'INSERT INTO product_review_stats (product_id, base_rating, base_reviews) VALUES (?, ?, ?)',
    ).run(productId, Number(product.rating) || 0, Number(product.reviews) || 0)
    stats = db.prepare('SELECT * FROM product_review_stats WHERE product_id = ?').get(productId)
  }
  const agg = db
    .prepare('SELECT COUNT(*) AS total, COALESCE(SUM(rating), 0) AS sum_rating FROM product_reviews WHERE product_id = ?')
    .get(productId)
  const baseReviews = Number(stats.base_reviews) || 0
  const baseRating = Number(stats.base_rating) || 0
  const written = Number(agg.total) || 0
  const total = baseReviews + written
  const average = total > 0 ? Math.round(((baseRating * baseReviews + Number(agg.sum_rating)) / total) * 10) / 10 : 0
  product.rating = Math.min(5, Math.max(0, average))
  product.reviews = total
  updateProductRow(db, product)
}

export function validateReviewInput(input) {
  const source = input && typeof input === 'object' ? input : {}
  const errors = {}
  const rating = Number(source.rating)
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    errors.rating = 'Pilih rating 1 hingga 5 bintang.'
  }
  const title = String(source.title || '').trim().replace(/\s+/g, ' ').slice(0, 80)
  const body = String(source.body || '').trim().replace(/\r\n/g, '\n').slice(0, 1200)
  if (body.length < 10) errors.body = 'Tulis ulasan minimal 10 karakter agar bermanfaat bagi pembeli lain.'
  const color = String(source.color || '').trim().slice(0, 60)
  const size = String(source.size || '').trim().slice(0, 30)
  const { photos, error: photoError } = sanitizeReviewPhotos(source.photos)
  if (photoError) errors.photos = photoError
  return { errors, value: { rating, title, body, color, size, photos } }
}

export function upsertReview(db, { productId, userId, input, verified = false }) {
  const now = nowIso()
  const existing = db
    .prepare('SELECT id, created_at FROM product_reviews WHERE product_id = ? AND user_id = ?')
    .get(productId, userId)
  if (existing) {
    db.prepare(
      `UPDATE product_reviews
       SET rating = ?, title = ?, body = ?, color = ?, size = ?, photos_json = ?, verified = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      input.rating,
      input.title,
      input.body,
      input.color,
      input.size,
      JSON.stringify(input.photos || []),
      verified ? 1 : 0,
      now,
      existing.id,
    )
    return { id: Number(existing.id), created: false }
  }
  const result = db
    .prepare(
      `INSERT INTO product_reviews (product_id, user_id, rating, title, body, color, size, photos_json, verified, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      productId,
      userId,
      input.rating,
      input.title,
      input.body,
      input.color,
      input.size,
      JSON.stringify(input.photos || []),
      verified ? 1 : 0,
      now,
      now,
    )
  return { id: Number(result.lastInsertRowid), created: true }
}

export function deleteReview(db, productId, userId) {
  const changed = db
    .prepare('DELETE FROM product_reviews WHERE product_id = ? AND user_id = ?')
    .run(productId, userId).changes
  return changed > 0
}

/** Produk yang dibeli user dan belum diulas — dipakai PDP untuk menandai "Beli lagi / ulas". */
export function listReviewableProductIds(db, userId) {
  return new Set(
    db
      .prepare('SELECT DISTINCT product_id FROM product_reviews WHERE user_id = ?')
      .all(userId)
      .map((row) => row.product_id),
  )
}

/* ── Laporan penjualan Admin ─────────────────────────────────── */

function jakartaDateKey(value) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${map.year}-${map.month}-${map.day}`
}

function dateLabelFromKey(key) {
  const [year, month, day] = key.split('-').map(Number)
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)))
}

export function buildAdminReport(db, { days = 14, now = new Date() } = {}) {
  const rangeDays = [7, 14, 30].includes(Number(days)) ? Number(days) : 14
  const rows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC').all()
  const products = listProducts(db, { includeDrafts: true })

  const summary = {
    revenue: 0,
    orders: 0,
    units: 0,
    averageOrderValue: 0,
    cancelledOrders: 0,
    cancelledValue: 0,
    totalDiscount: 0,
    pendingPaymentOrders: 0,
    pendingPaymentValue: 0,
    customers: 0,
    freeShippingOrders: 0,
  }
  const customerSet = new Set()
  const statusBreakdown = { processing: 0, packed: 0, shipped: 0, completed: 0, cancelled: 0 }
  const paymentMap = new Map()
  const promoMap = new Map()
  const productMap = new Map()

  rows.forEach((row) => {
    const status = row.status
    if (statusBreakdown[status] !== undefined) statusBreakdown[status] += 1
    const items = parseJson(row.items_json, [])
    const itemsList = Array.isArray(items) ? items : []

    if (status === 'cancelled') {
      summary.cancelledOrders += 1
      summary.cancelledValue += Number(row.total) || 0
      return
    }
    summary.revenue += Number(row.total) || 0
    summary.orders += 1
    summary.units += Number(row.item_count) || 0
    summary.totalDiscount += (Number(row.discount) || 0) + (Number(row.shipping_discount) || 0)
    if (row.payment_status !== 'paid' && row.payment_id !== 'cod') {
      summary.pendingPaymentOrders += 1
      summary.pendingPaymentValue += Number(row.total) || 0
    }
    if (Number(row.shipping_cost) === 0) summary.freeShippingOrders += 1
    customerSet.add(row.user_id)

    const payKey = row.payment_id || 'lainnya'
    const pay = paymentMap.get(payKey) || { id: payKey, label: row.payment_label || payKey, orders: 0, revenue: 0 }
    pay.orders += 1
    pay.revenue += Number(row.total) || 0
    paymentMap.set(payKey, pay)

    const promoCode = row.promo_code || ''
    const promoDiscount = (Number(row.discount) || 0) + (Number(row.shipping_discount) || 0)
    if (promoCode) {
      const entry = promoMap.get(promoCode) || {
        code: promoCode,
        label: row.promo_label || promoCode,
        uses: 0,
        discount: 0,
        revenue: 0,
      }
      entry.uses += 1
      entry.discount += promoDiscount
      entry.revenue += Number(row.total) || 0
      promoMap.set(promoCode, entry)
    }

    itemsList.forEach((item) => {
      const id = item.id || item.productId || item.name
      const entry = productMap.get(id) || {
        productId: id,
        name: item.name || id,
        category: item.category || '',
        image: item.image || '',
        units: 0,
        revenue: 0,
      }
      entry.units += Number(item.qty) || 0
      entry.revenue += (Number(item.price) || 0) * (Number(item.qty) || 0)
      productMap.set(id, entry)
    })
  })

  summary.averageOrderValue = summary.orders > 0 ? Math.round(summary.revenue / summary.orders) : 0
  summary.customers = customerSet.size

  // Deret harian N hari terakhir menurut zona waktu Jakarta.
  const series = []
  const indexByKey = new Map()
  const today = new Date(now)
  for (let offset = rangeDays - 1; offset >= 0; offset -= 1) {
    const day = new Date(today.getTime() - offset * 24 * 60 * 60 * 1000)
    const key = jakartaDateKey(day)
    if (indexByKey.has(key)) continue
    indexByKey.set(key, series.length)
    series.push({ date: key, label: dateLabelFromKey(key), revenue: 0, orders: 0, units: 0 })
  }
  rows.forEach((row) => {
    if (row.status === 'cancelled') return
    const key = jakartaDateKey(row.created_at)
    const index = indexByKey.get(key)
    if (index === undefined) return
    series[index].revenue += Number(row.total) || 0
    series[index].orders += 1
    series[index].units += Number(row.item_count) || 0
  })

  const activeProducts = products.filter((product) => product.status === 'active')
  const lowStock = activeProducts
    .filter((product) => product.stock <= 5)
    .sort((a, b) => a.stock - b.stock)
    .slice(0, 8)
    .map((product) => ({
      id: product.id,
      name: product.name,
      category: product.category,
      image: product.images[0] || '',
      stock: product.stock,
      price: product.price,
    }))

  const inventoryValue = activeProducts.reduce(
    (sum, product) => sum + (Number(product.price) || 0) * Math.max(0, Number(product.stock) || 0),
    0,
  )

  return {
    generatedAt: now.toISOString(),
    rangeDays,
    summary: {
      ...summary,
      activeProducts: activeProducts.length,
      draftProducts: products.length - activeProducts.length,
      outOfStock: activeProducts.filter((product) => product.stock <= 0).length,
      lowStock: activeProducts.filter((product) => product.stock > 0 && product.stock <= 5).length,
      inventoryValue,
      totalCatalogUnits: activeProducts.reduce((sum, product) => sum + Math.max(0, Number(product.stock) || 0), 0),
    },
    series,
    statusBreakdown,
    paymentBreakdown: [...paymentMap.values()].sort((a, b) => b.revenue - a.revenue),
    promos: [...promoMap.values()].sort((a, b) => b.uses - a.uses),
    topProducts: [...productMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 6),
    lowStock,
  }
}

export function paymentMethodLabel(paymentId) {
  return PAYMENT_METHODS.find((method) => method.id === paymentId)?.label || getPaymentMethod(paymentId)?.label || paymentId
}

export function courierLabelOf(courierId) {
  return SHIPPING_COURIERS.find((courier) => courier.id === courierId)?.label || getCourier(courierId)?.label || ''
}
