/* Fit guidance: mencocokkan ukuran tubuh di profil dengan dimensi produk,
   dan menghitung status garansi paspor produk. Semua perhitungan di sisi klien. */

const NUMBER = '(\\d+(?:[.,]\\d+)?)'

function toNumber(value) {
  return Number(String(value).replace(',', '.'))
}

/** Membaca dimensi produk dari baris spesifikasi (Dimensi / Ukuran). */
export function parseProductFit(product) {
  const specs = Array.isArray(product?.specs) ? product.specs : []
  const readSpec = (pattern) => {
    for (const entry of specs) {
      if (!Array.isArray(entry)) continue
      const [label, value] = entry
      if (pattern.test(String(label || ''))) return String(value || '')
    }
    return ''
  }

  const category = product?.category || ''
  const dimension = readSpec(/dimension|dimensi/i)

  if (category === 'watches') {
    const match = new RegExp(`diameter\\s*${NUMBER}\\s*mm`, 'i').exec(dimension)
    return { category, caseDiameterMm: match ? toNumber(match[1]) : null, dimension }
  }

  if (category === 'bags') {
    const match = new RegExp(`${NUMBER}\\s*[×x]\\s*${NUMBER}\\s*[×x]\\s*${NUMBER}\\s*cm`, 'i').exec(
      dimension,
    )
    return {
      category,
      bag: match
        ? { width: toNumber(match[1]), height: toNumber(match[2]), depth: toNumber(match[3]) }
        : null,
      dimension,
    }
  }

  if (category === 'eyewear') {
    const lens = new RegExp(`lebar lensa\\s*${NUMBER}\\s*mm`, 'i').exec(dimension)
    const bridge = new RegExp(`jembatan\\s*${NUMBER}\\s*mm`, 'i').exec(dimension)
    return {
      category,
      frameWidthMm: lens && bridge ? Math.round(toNumber(lens[1]) * 2 + toNumber(bridge[1])) : null,
      dimension,
    }
  }

  if (category === 'jewelry') {
    const sizeText = readSpec(/ukuran/i)
    const listed = /tersedia ukuran\s+([^.]+)/i.exec(sizeText)
    const ringSizes = listed
      ? listed[1]
          .split(/,|\s+dan\s+|\s+/)
          .map((part) => Number(part.trim()))
          .filter((value) => Number.isFinite(value) && value > 0)
      : []
    return { category, ringSizes, dimension, sizeText }
  }

  return { category, dimension }
}

function guidance(label, verdict, text) {
  return { label, verdict, text }
}

/**
 * Mengembalikan daftar panduan kecocokan berdasarkan profil ukuran pengguna.
 * verdict: 'ok' (cocok) | 'warn' (perlu pertimbangan) | 'info' (belum ada data profil).
 */
export function buildFitGuidance(product, sizes) {
  const parsed = parseProductFit(product)
  const list = []
  const wristCm = Number(sizes?.wristCm) || null
  const ringSize = Number(sizes?.ringSize) || null
  const faceWidthMm = Number(sizes?.faceWidthMm) || null

  if (parsed.category === 'watches') {
    if (!parsed.caseDiameterMm) return { parsed, list }
    if (wristCm) {
      const wristMm = wristCm * 10
      const min = wristMm / 4.6
      const max = wristMm / 3.8
      const d = parsed.caseDiameterMm
      if (d > max + 1) {
        list.push(
          guidance(
            'Jam tangan',
            'warn',
            `Diameter ${d} mm cenderung besar untuk pergelangan ${wristCm} cm. Ukuran yang paling seimbang ${Math.round(min)}–${Math.round(max)} mm.`,
          ),
        )
      } else if (d < min - 1.5) {
        list.push(
          guidance(
            'Jam tangan',
            'warn',
            `Diameter ${d} mm terasa mungil untuk pergelangan ${wristCm} cm. Ukuran yang paling seimbang ${Math.round(min)}–${Math.round(max)} mm.`,
          ),
        )
      } else {
        list.push(
          guidance(
            'Jam tangan',
            'ok',
            `Cocok untuk pergelangan ${wristCm} cm — diameter ${d} mm berada di rentang seimbang (${Math.round(min)}–${Math.round(max)} mm).`,
          ),
        )
      }
    } else {
      list.push(
        guidance(
          'Jam tangan',
          'info',
          `Diameter casing ${parsed.caseDiameterMm} mm. Isi lingkar pergelangan di profil untuk melihat kecocokannya.`,
        ),
      )
    }
    return { parsed, list }
  }

  if (parsed.category === 'eyewear') {
    if (!parsed.frameWidthMm) return { parsed, list }
    if (faceWidthMm) {
      const diff = parsed.frameWidthMm - faceWidthMm
      if (diff > 4) {
        list.push(
          guidance(
            'Kacamata',
            'warn',
            `Lebar bingkai ${parsed.frameWidthMm} mm lebih lebar dari wajah Anda (${faceWidthMm} mm) — bisa terasa longgar di pelipis.`,
          ),
        )
      } else if (diff < -22) {
        list.push(
          guidance(
            'Kacamata',
            'warn',
            `Lebar bingkai ${parsed.frameWidthMm} mm terasa sempit untuk wajah ${faceWidthMm} mm — pertimbangkan bingkai yang lebih lebar.`,
          ),
        )
      } else {
        list.push(
          guidance(
            'Kacamata',
            'ok',
            `Cocok untuk lebar wajah ${faceWidthMm} mm — lebar bingkai ${parsed.frameWidthMm} mm proporsional.`,
          ),
        )
      }
    } else {
      list.push(
        guidance(
          'Kacamata',
          'info',
          `Lebar bingkai ${parsed.frameWidthMm} mm. Isi lebar wajah di profil untuk melihat kecocokannya.`,
        ),
      )
    }
    return { parsed, list }
  }

  if (parsed.category === 'jewelry') {
    if (parsed.ringSizes.length === 0) return { parsed, list }
    const available = parsed.ringSizes.join(', ')
    if (ringSize) {
      if (parsed.ringSizes.some((size) => Math.abs(size - ringSize) < 0.01)) {
        list.push(
          guidance('Cincin', 'ok', `Cocok — ukuran cincin Anda (US ${ringSize}) tersedia untuk model ini.`),
        )
      } else {
        list.push(
          guidance(
            'Cincin',
            'warn',
            `Ukuran cincin Anda (US ${ringSize}) belum tersedia. Pilihan ukuran model ini: ${available}.`,
          ),
        )
      }
    } else {
      list.push(
        guidance(
          'Cincin',
          'info',
          `Tersedia ukuran US ${available}. Isi ukuran cincin di profil untuk melihat kecocokannya.`,
        ),
      )
    }
    return { parsed, list }
  }

  return { parsed, list }
}

/** Status masa garansi paspor produk (aktif, berakhir, lewat, atau dinonaktifkan). */
export function getWarrantyInfo(passport, nowMs = Date.now()) {
  const end = new Date(passport?.warrantyEndsAt).getTime()
  const start = new Date(passport?.purchasedAt).getTime()
  const valid = Number.isFinite(end)
  const voided = passport?.status !== 'active'
  const daysLeft = valid ? Math.ceil((end - nowMs) / 86_400_000) : 0
  const active = !voided && valid && end > nowMs
  const expired = !voided && valid && end <= nowMs
  const totalMs = valid && Number.isFinite(start) ? Math.max(1, end - start) : 0
  const progress = totalMs > 0 ? Math.min(100, Math.max(0, Math.round(((nowMs - start) / totalMs) * 100))) : 100

  if (voided) {
    return {
      state: 'void',
      active: false,
      expired: false,
      daysLeft: 0,
      progress,
      label: 'Dinonaktifkan',
      detail: passport?.voidReason || 'Paspor ini tidak lagi berlaku.',
    }
  }
  if (expired) {
    return {
      state: 'expired',
      active: false,
      expired: true,
      daysLeft: 0,
      progress: 100,
      label: 'Masa garansi berakhir',
      detail: 'Masa garansi produk ini sudah lewat.',
    }
  }
  if (!valid) {
    return {
      state: 'unknown',
      active: false,
      expired: false,
      daysLeft: 0,
      progress: 0,
      label: 'Data garansi tidak tersedia',
      detail: '',
    }
  }
  return {
    state: 'active',
    active: true,
    expired: false,
    daysLeft,
    progress,
    label: 'Garansi aktif',
    detail: `Berlaku ${daysLeft} hari lagi — hingga ${formatLongDate(passport?.warrantyEndsAt)}.`,
  }
}

export function formatLongDate(value) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(date)
}
