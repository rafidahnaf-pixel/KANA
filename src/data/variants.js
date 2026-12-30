/* Varian ukuran produk & panduan ukuran.
   Ukuran diturunkan dari kategori dan spesifikasi produk sehingga produk lama
   di database tetap memiliki pilihan ukuran tanpa migrasi khusus. */
import { parseProductFit } from '../lib/fit.js'

export const WATCH_SIZES = [
  { value: '16 cm', label: 'Tali 16 cm', labelEn: '16 cm strap', hint: 'Pergelangan 14–16 cm', hintEn: 'Wrist 14–16 cm' },
  { value: '18 cm', label: 'Tali 18 cm', labelEn: '18 cm strap', hint: 'Pergelangan 16–18,5 cm', hintEn: 'Wrist 16–18.5 cm' },
  { value: '20 cm', label: 'Tali 20 cm', labelEn: '20 cm strap', hint: 'Pergelangan 18,5–21 cm', hintEn: 'Wrist 18.5–21 cm' },
]

export const BRACELET_SIZES = [
  { value: '16 cm', label: '16 cm', hint: 'Pergelangan 14–15,5 cm', hintEn: 'Wrist 14–15.5 cm' },
  { value: '18 cm', label: '18 cm', hint: 'Pergelangan 15,5–17,5 cm', hintEn: 'Wrist 15.5–17.5 cm' },
  { value: '20 cm', label: '20 cm', hint: 'Pergelangan 17,5–19,5 cm', hintEn: 'Wrist 17.5–19.5 cm' },
]

export const NECKLACE_SIZES = [
  { value: '40 cm', label: '40 cm', hint: 'Choker · di pangkal leher', hintEn: 'Choker · at the base of the neck' },
  { value: '45 cm', label: '45 cm', hint: 'Standar · di atas tulang selangka', hintEn: 'Standard · just above the collarbone' },
  { value: '50 cm', label: '50 cm', hint: 'Panjang · di bawah tulang selangka', hintEn: 'Long · below the collarbone' },
]

/** Konfigurasi ukuran untuk sebuah produk. `options` kosong berarti produk tidak memerlukan ukuran. */
export function getProductSizeConfig(product) {
  if (!product) return { key: 'none', label: '', options: [], guide: null }
  if (product.category === 'watches') {
    return { key: 'watch', label: 'Panjang tali', labelEn: 'Strap length', options: WATCH_SIZES, guide: 'watch' }
  }
  if (product.category === 'jewelry') {
    const parsed = parseProductFit(product)
    if (Array.isArray(parsed.ringSizes) && parsed.ringSizes.length > 0) {
      return {
        key: 'ring',
        label: 'Ukuran cincin (US)',
        labelEn: 'Ring size (US)',
        options: parsed.ringSizes.map((size) => ({
          value: String(size),
          label: `US ${size}`,
          hint: `Diameter dalam ± ${(11.63 + 0.8128 * size).toFixed(1).replace('.', ',')} mm`,
          hintEn: `Inner diameter ± ${(11.63 + 0.8128 * size).toFixed(1)} mm`,
        })),
        guide: 'ring',
      }
    }
    const haystack = `${product.name || ''} ${product.tagline || ''}`
    if (/gelang|bracelet/i.test(haystack)) {
      return { key: 'bracelet', label: 'Panjang gelang', labelEn: 'Bracelet length', options: BRACELET_SIZES, guide: 'bracelet' }
    }
    return { key: 'necklace', label: 'Panjang kalung', labelEn: 'Necklace length', options: NECKLACE_SIZES, guide: 'necklace' }
  }
  return { key: 'none', label: '', options: [], guide: null }
}

export function getSizeValues(product) {
  return getProductSizeConfig(product).options.map((option) => option.value)
}

/** Ukuran bawaan untuk produk; memakai profil ukuran pengguna bila tersedia. */
export function getDefaultSize(product, sizes = null) {
  const config = getProductSizeConfig(product)
  if (config.options.length === 0) return ''
  const values = config.options.map((option) => option.value)
  const wrist = Number(sizes?.wristCm) || null
  const ring = Number(sizes?.ringSize) || null

  if (config.key === 'watch' || config.key === 'bracelet') {
    if (wrist) {
      const target = wrist + (config.key === 'bracelet' ? 1 : 2)
      if (target <= 16) return '16 cm'
      if (target <= 19) return '18 cm'
      return '20 cm'
    }
    return '18 cm'
  }
  if (config.key === 'ring') {
    if (ring) {
      const exact = config.options.find((option) => Math.abs(Number(option.value) - ring) < 0.01)
      if (exact) return exact.value
      const nearest = config.options.reduce((best, option) =>
        Math.abs(Number(option.value) - ring) < Math.abs(Number(best.value) - ring) ? option : best,
      )
      return nearest.value
    }
    return values.includes('7') ? '7' : values[0]
  }
  if (config.key === 'necklace') {
    return values.includes('45 cm') ? '45 cm' : values[0]
  }
  return values[0]
}

export function isSizeValid(product, size) {
  const values = getSizeValues(product)
  if (values.length === 0) return size === '' || size === undefined || size === null
  return values.includes(String(size || ''))
}

/** Rekomendasi ukuran berdasarkan profil; null bila profil belum relevan. */
export function recommendSize(product, sizes = null) {
  if (!sizes) return null
  const config = getProductSizeConfig(product)
  if (config.options.length === 0) return null
  const wrist = Number(sizes.wristCm) || null
  const ring = Number(sizes.ringSize) || null
  const value = getDefaultSize(product, sizes)

  if ((config.key === 'watch' || config.key === 'bracelet') && wrist) {
    const extra = config.key === 'bracelet' ? 1 : 2
    const isWatch = config.key === 'watch'
    return {
      value,
      reason: `Lingkar pergelangan Anda ${String(wrist).replace('.', ',')} cm - ${isWatch ? 'tali' : 'gelang'} ${value} pas (pergelangan + ${extra} cm).`,
      reasonEn: `Your wrist is ${wrist} cm — ${isWatch ? 'strap' : 'bracelet'} ${value} fits (wrist + ${extra} cm).`,
    }
  }
  if (config.key === 'ring' && ring) {
    const exact = config.options.some((option) => Math.abs(Number(option.value) - ring) < 0.01)
    return {
      value,
      reason: exact
        ? `Sesuai profil ukuran cincin Anda: US ${ring}.`
        : `Profil cincin Anda US ${ring}; ukuran terdekat yang tersedia US ${value}.`,
      reasonEn: exact
        ? `Matches your ring profile: US ${ring}.`
        : `Your ring profile is US ${ring}; the closest available size is US ${value}.`,
    }
  }
  return null
}

/** Tabel panduan ukuran lengkap per jenis produk. */
export const SIZE_GUIDES = {
  watch: {
    title: 'Panduan Ukuran Jam Tangan',
    intro:
      'Jam tangan yang pas membuat pergelangan terlihat proporsional dan nyaman dipakai seharian. Dua hal yang perlu diperhatikan: diameter casing dan panjang tali.',
    howTo: [
      'Lingkarkan pita ukur (atau seutas tali lalu ukur dengan penggaris) tepat di atas tulang pergelangan tangan.',
      'Catat lingkar pergelangan dalam sentimeter tanpa menambahkan kelonggaran.',
      'Pilih panjang tali sesuai tabel; bila berada di antara dua ukuran, pilih yang lebih panjang agar dapat dilubangi tambahan.',
    ],
    tables: [
      {
        caption: 'Rekomendasi diameter casing & panjang tali',
        head: ['Lingkar pergelangan', 'Diameter casing ideal', 'Panjang tali'],
        rows: [
          ['14 – 15,5 cm', '30 – 34 mm', '16 cm'],
          ['15,5 – 17,5 cm', '34 – 38 mm', '18 cm'],
          ['17,5 – 19 cm', '38 – 42 mm', '18 – 20 cm'],
          ['Lebih dari 19 cm', '40 – 44 mm', '20 cm'],
        ],
      },
    ],
    tip: 'Casing dikatakan terlalu besar bila lug melebihi lebar pergelangan tangan; terlalu kecil bila tali menyisakan celah berlebih saat dikaitkan.',
  },
  ring: {
    title: 'Panduan Ukuran Cincin',
    intro:
      'Ukuran cincin KANA mengikuti standar US. Gunakan tabel konversi di bawah untuk mencocokkan diameter dalam atau lingkar jari Anda.',
    howTo: [
      'Lilitkan seutas benang atau kertas tipis di pangkal jari, lalu tandai titik pertemuannya.',
      'Ukur panjang benang dengan penggaris (dalam mm) untuk mendapatkan lingkar jari.',
      'Cocokkan dengan kolom lingkar jari, atau ukur diameter dalam cincin lama Anda dalam mm.',
    ],
    tables: [
      {
        caption: 'Konversi ukuran cincin US',
        head: ['Ukuran US', 'Diameter dalam', 'Lingkar jari'],
        rows: [
          ['5', '15,7 mm', '49,3 mm'],
          ['6', '16,5 mm', '51,9 mm'],
          ['7', '17,3 mm', '54,4 mm'],
          ['8', '18,1 mm', '57,0 mm'],
          ['9', '18,9 mm', '59,5 mm'],
          ['10', '19,8 mm', '62,1 mm'],
          ['11', '20,6 mm', '64,6 mm'],
          ['12', '21,4 mm', '67,2 mm'],
        ],
      },
    ],
    tip: 'Ukur jari di sore hari saat suhu ruangan normal — jari sedikit membesar di pagi hari dan saat cuaca panas. Bila ragu di antara dua ukuran, pilih yang lebih besar.',
  },
  bracelet: {
    title: 'Panduan Ukuran Gelang',
    intro:
      'Gelang rantai sebaiknya duduk nyaman tanpa menekan pergelangan. Pilih panjang sekitar 1–1,5 cm lebih panjang dari lingkar pergelangan tangan Anda.',
    howTo: [
      'Ukur lingkar pergelangan tangan tepat di atas tulang pergelangan.',
      'Tambahkan 1–1,5 cm untuk kelonggaran nyaman.',
      'Pilih panjang gelang terdekat dari hasil penjumlahan tersebut.',
    ],
    tables: [
      {
        caption: 'Rekomendasi panjang gelang',
        head: ['Lingkar pergelangan', 'Panjang gelang', 'Hasil'],
        rows: [
          ['14 – 15,5 cm', '16 cm', 'Pas, sedikit longgar'],
          ['15,5 – 17,5 cm', '18 cm', 'Pas dan nyaman'],
          ['17,5 – 19,5 cm', '20 cm', 'Pas untuk pergelangan besar'],
        ],
      },
    ],
    tip: 'Untuk gaya bertumpuk (stacking), padukan panjang yang sama atau selisih 1–2 cm agar rantai tidak saling melilit.',
  },
  necklace: {
    title: 'Panduan Panjang Kalung',
    intro:
      'Panjang kalung menentukan jatuhnya liontin di dada. Pilih sesuai bentuk leher, garis pakaian, dan posisi liontin yang Anda inginkan.',
    howTo: [
      'Ukur lingkar leher pangkal sebagai acuan dasar (umumnya 35–38 cm).',
      'Gunakan pita ukur yang dililitkan longgar di leher hingga posisi liontin yang diinginkan.',
      'Cocokkan hasilnya dengan pilihan panjang yang tersedia.',
    ],
    tables: [
      {
        caption: 'Posisi kalung di dada',
        head: ['Panjang', 'Posisi', 'Cocok untuk'],
        rows: [
          ['40 cm', 'Choker — di pangkal leher', 'Leher jenjang, tampilan rapi'],
          ['45 cm', 'Standar — di atas tulang selangka', 'Pemakaian harian, hampir semua liontin'],
          ['50 cm', 'Panjang — di bawah tulang selangka', 'Liontin besar, dipadukan dengan kemeja'],
        ],
      },
    ],
    tip: 'Bila memiliki liontin besar, tambahkan 2–5 cm dari panjang nyaman Anda agar liontin tidak tertarik garis leher pakaian.',
  },
}

/** English edition of the size guides (same structure as SIZE_GUIDES). */
export const SIZE_GUIDES_EN = {
  watch: {
    title: 'Watch Size Guide',
    intro:
      'A well-fitted watch makes your wrist look proportional and stays comfortable all day. Two things matter most: case diameter and strap length.',
    howTo: [
      'Wrap a measuring tape (or a piece of string, then measure it with a ruler) snugly around your wrist bone.',
      'Note your wrist circumference in centimetres without adding any slack.',
      'Pick the strap length from the table; if you fall between two sizes, go longer so extra holes can be punched.',
    ],
    tables: [
      {
        caption: 'Recommended case diameter & strap length',
        head: ['Wrist circumference', 'Ideal case diameter', 'Strap length'],
        rows: [
          ['14 – 15.5 cm', '30 – 34 mm', '16 cm'],
          ['15.5 – 17.5 cm', '34 – 38 mm', '18 cm'],
          ['17.5 – 19 cm', '38 – 42 mm', '18 – 20 cm'],
          ['Over 19 cm', '40 – 44 mm', '20 cm'],
        ],
      },
    ],
    tip: 'A case is too large when the lugs extend past the width of your wrist, and too small when the strap leaves excess gap at the clasp.',
  },
  ring: {
    title: 'Ring Size Guide',
    intro:
      'KANA ring sizes follow the US standard. Use the conversion table below to match your inner diameter or finger circumference.',
    howTo: [
      'Wrap a piece of string or thin paper around the base of your finger and mark where the ends meet.',
      'Measure the string with a ruler (in mm) to get your finger circumference.',
      'Match it against the circumference column, or measure the inner diameter of a ring you already own in mm.',
    ],
    tables: [
      {
        caption: 'US ring size conversion',
        head: ['US size', 'Inner diameter', 'Finger circumference'],
        rows: [
          ['5', '15.7 mm', '49.3 mm'],
          ['6', '16.5 mm', '51.9 mm'],
          ['7', '17.3 mm', '54.4 mm'],
          ['8', '18.1 mm', '57.0 mm'],
          ['9', '18.9 mm', '59.5 mm'],
          ['10', '19.8 mm', '62.1 mm'],
          ['11', '20.6 mm', '64.6 mm'],
          ['12', '21.4 mm', '67.2 mm'],
        ],
      },
    ],
    tip: 'Measure your finger in the afternoon at room temperature — fingers are slightly larger in the morning and in hot weather. If you are between two sizes, choose the larger one.',
  },
  bracelet: {
    title: 'Bracelet Size Guide',
    intro:
      'Chain bracelets should sit comfortably without pressing into your wrist. Choose a length roughly 1–1.5 cm longer than your wrist circumference.',
    howTo: [
      'Measure your wrist circumference just above the wrist bone.',
      'Add 1–1.5 cm for a comfortable drape.',
      'Choose the bracelet length closest to that total.',
    ],
    tables: [
      {
        caption: 'Recommended bracelet length',
        head: ['Wrist circumference', 'Bracelet length', 'Fit'],
        rows: [
          ['14 – 15.5 cm', '16 cm', 'Fitted, slightly relaxed'],
          ['15.5 – 17.5 cm', '18 cm', 'Fitted and comfortable'],
          ['17.5 – 19.5 cm', '20 cm', 'Fitted for larger wrists'],
        ],
      },
    ],
    tip: 'For a stacked look, pair the same length or lengths 1–2 cm apart so the chains do not tangle.',
  },
  necklace: {
    title: 'Necklace Length Guide',
    intro:
      'Necklace length determines where the pendant falls on your chest. Choose according to your neckline, outfit and the pendant position you want.',
    howTo: [
      'Measure the base of your neck as a starting reference (usually 35–38 cm).',
      'Use a measuring tape draped loosely around your neck down to where you want the pendant to sit.',
      'Match the result against the available lengths.',
    ],
    tables: [
      {
        caption: 'Where the necklace falls',
        head: ['Length', 'Position', 'Best for'],
        rows: [
          ['40 cm', 'Choker — at the base of the neck', 'Slender necks, neat looks'],
          ['45 cm', 'Standard — just above the collarbone', 'Everyday wear, almost any pendant'],
          ['50 cm', 'Long — below the collarbone', 'Statement pendants, layered with shirts'],
        ],
      },
    ],
    tip: 'If you wear a large pendant, add 2–5 cm to your comfortable length so the pendant does not catch on the neckline of your clothes.',
  },
}
