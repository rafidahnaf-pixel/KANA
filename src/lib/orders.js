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

export function formatOrderDateTime(value) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return 'Waktu tidak tersedia'
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
