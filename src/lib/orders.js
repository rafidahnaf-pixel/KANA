/* Metadata status pesanan yang dipakai bersama oleh halaman Akun dan Dasbor Admin.
   Label mengikuti status yang disimpan backend (processing, packed, shipped, completed, cancelled). */

export const ORDER_STATUS_ORDER = ['processing', 'packed', 'shipped', 'completed', 'cancelled']

export const ORDER_STATUS_META = {
  processing: {
    label: 'Diproses',
    tone: 'processing',
    description: 'Pesanan diterima dan menunggu diproses.',
  },
  packed: {
    label: 'Dikemas',
    tone: 'packed',
    description: 'Pesanan sedang dikemas oleh tim KANA.',
  },
  shipped: {
    label: 'Dikirim',
    tone: 'shipped',
    description: 'Pesanan telah diserahkan ke kurir.',
  },
  completed: {
    label: 'Selesai',
    tone: 'completed',
    description: 'Pesanan telah diterima pelanggan.',
  },
  cancelled: {
    label: 'Dibatalkan',
    tone: 'cancelled',
    description: 'Pesanan dibatalkan; stok produk dikembalikan.',
  },
}

export const ORDER_NEXT_STATUS = {
  processing: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['completed'],
  completed: [],
  cancelled: [],
}

export const ORDER_NEXT_FORWARD = {
  processing: 'packed',
  packed: 'shipped',
  shipped: 'completed',
  completed: null,
  cancelled: null,
}

export const ORDER_ACTION_LABEL = {
  packed: 'Kemas Pesanan',
  shipped: 'Tandai Dikirim',
  completed: 'Tandai Selesai',
  cancelled: 'Batalkan Pesanan',
}

/** Status yang boleh dibatalkan oleh pembeli sendiri (hanya saat masih Diproses). */
export function canUserCancelOrder(status) {
  return status === 'processing'
}

export function getOrderStatusMeta(status) {
  return (
    ORDER_STATUS_META[status] || {
      label: status || 'Tidak diketahui',
      tone: 'processing',
      description: '',
    }
  )
}

const ID_MONTHS = {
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

/** Mengubah tanggal panjang berformat Indonesia ("Senin, 5 Januari 2027") ke locale lain. */
export function localizeLongDate(value, locale = 'id-ID') {
  if (!value || locale === 'id-ID') return value || ''
  const match = /^\w+,?\s+(\d{1,2})\s+(\w+)\s+(\d{4})$/.exec(String(value).trim())
  if (!match || !ID_MONTHS[match[2]]) return value
  const date = new Date(Date.UTC(Number(match[3]), ID_MONTHS[match[2]] - 1, Number(match[1])))
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

export function formatOrderDateTime(value, locale = 'id-ID') {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return locale === 'id-ID' ? 'Waktu tidak tersedia' : 'Time unavailable'
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
