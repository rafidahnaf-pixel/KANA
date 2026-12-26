/* QRIS simulasi untuk checkout demo.
   Payload mengikuti struktur TLV EMVCo/QRIS (dynamic, nominal IDR) dan diberi
   CRC16-CCITT. Kode QR dibuat sepenuhnya di peramban — tidak ada acquirer,
   bank, atau penyedia pembayaran nyata yang dihubungi. */
import qrcode from 'qrcode-generator'

export const QRIS_MERCHANT = Object.freeze({
  name: 'KANA ATELIER AKSESORI',
  city: 'JAKARTA SELATAN',
  postalCode: '12190',
  nmid: 'ID1026000123456',
  merchantPan: '9360001234567890',
  criteria: 'UMI',
  mcc: '5651',
  currency: '360',
  country: 'ID',
})

function tlv(id, value) {
  const text = String(value)
  return `${id}${String(text.length).padStart(2, '0')}${text}`
}

/** CRC16-CCITT (poly 0x1021, init 0xFFFF) — checksum standar tag 63 QRIS/EMVCo. */
export function crc16Ccitt(input) {
  let crc = 0xffff
  for (let index = 0; index < input.length; index += 1) {
    crc ^= input.charCodeAt(index) << 8
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

/** Membangun payload QRIS dinamis dengan nominal terkunci sesuai total pesanan. */
export function buildQrisPayload({ amount = 0 } = {}) {
  const nominal = Math.max(0, Math.round(Number(amount) || 0))
  const merchantAccount =
    tlv('00', 'ID.CO.QRIS.WWW') +
    tlv('01', QRIS_MERCHANT.merchantPan) +
    tlv('02', QRIS_MERCHANT.nmid) +
    tlv('03', QRIS_MERCHANT.criteria)

  const body = [
    tlv('00', '01'),
    tlv('01', nominal > 0 ? '12' : '11'),
    tlv('26', merchantAccount),
    tlv('52', QRIS_MERCHANT.mcc),
    tlv('53', QRIS_MERCHANT.currency),
    nominal > 0 ? tlv('54', nominal) : '',
    tlv('58', QRIS_MERCHANT.country),
    tlv('59', QRIS_MERCHANT.name),
    tlv('60', QRIS_MERCHANT.city),
    tlv('61', QRIS_MERCHANT.postalCode),
    '6304',
  ].join('')

  return `${body}${crc16Ccitt(body)}`
}

/** Memvalidasi checksum payload QRIS (dipakai untuk pengujian mandiri). */
export function isValidQrisPayload(payload) {
  if (typeof payload !== 'string' || payload.length < 8) return false
  if (payload.slice(-8, -4) !== '6304') return false
  return crc16Ccitt(payload.slice(0, -4)) === payload.slice(-4)
}

/** Menghasilkan matriks QR (path SVG) dari payload QRIS secara lokal. */
export function createQrMatrix(text) {
  const qr = qrcode(0, 'M')
  qr.addData(text)
  qr.make()
  const count = qr.getModuleCount()
  let path = ''
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (qr.isDark(row, col)) path += `M${col} ${row}h1v1h-1z`
    }
  }
  return { count, path }
}
