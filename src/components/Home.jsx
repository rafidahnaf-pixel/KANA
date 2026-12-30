import { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  CreditCard,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react'
import Reveal from './Reveal'
import ProductCard from './ProductCard'
import Stars from './Stars'
import { CATEGORIES, getCategoryLabel } from '../data/products'
import { useCatalog } from '../context/CatalogContext'
import { JOURNAL_ARTICLES, TESTIMONIALS } from '../data/content'
import { buildShopUrl } from '../hooks'
import { formatIDR } from '../lib/utils'
import { useI18n } from '../context/I18nContext'

const CATEGORY_ORDER = ['watches', 'bags', 'eyewear', 'jewelry']

const BENEFITS = [
  {
    icon: Truck,
    title: 'Gratis pengiriman',
    text: 'Untuk pesanan di atas Rp1.500.000',
  },
  {
    icon: ShieldCheck,
    title: 'Garansi resmi 2 tahun',
    text: 'Didukung layanan purna jual KANA',
  },
  {
    icon: RotateCcw,
    title: 'Retur 30 hari',
    text: 'Tukar atau kembalikan tanpa ribet',
  },
  {
    icon: CreditCard,
    title: 'Pembayaran aman',
    text: 'Virtual account, QRIS, dan kartu',
  },
]

const MARQUEE_WORDS = [
  'Small batches',
  'Full-grain leather',
  'Sapphire crystal',
  '18K gold vermeil',
  'Hand-finished',
  'Made in Indonesia',
]

function CategoryCard({ category, index, count }) {
  const { t, isEn } = useI18n()
  const label = isEn && category.labelEn ? category.labelEn : category.label
  return (
    <Reveal className={`cat-card cat-card--${category.id}`} delay={index * 80}>
      <a href={`#${buildShopUrl({ category: category.id })}`} className="cat-card__link">
        <img src={category.image} alt={t('Koleksi {name} KANA', { name: label })} loading="lazy" decoding="async" />
        <span className="cat-card__shade" aria-hidden="true" />
        <span className="cat-card__index">0{index + 1}</span>
        <span className="cat-card__count">{t('{n} produk', { n: String(count).padStart(2, '0') })}</span>
        <span className="cat-card__content">
          <span className="cat-card__kicker">{category.short}</span>
          <span className="cat-card__title">{label}</span>
          <span className="cat-card__desc">{isEn && category.descriptionEn ? category.descriptionEn : category.description}</span>
        </span>
        <span className="cat-card__arrow" aria-hidden="true">
          <ArrowUpRight size={20} strokeWidth={1.7} />
        </span>
      </a>
    </Reveal>
  )
}

function SectionHead({ eyebrow, title, description, light = false, center = false }) {
  return (
    <div className={`section-head${light ? ' section-head--light' : ''}${center ? ' section-head--center' : ''}`}>
      <Reveal className="section-head__main">
        <span className="eyebrow">{eyebrow}</span>
        <h2 className="section-title">{title}</h2>
      </Reveal>
      {description ? (
        <Reveal className="section-head__aside" delay={100}>
          <p>{description}</p>
        </Reveal>
      ) : null}
    </div>
  )
}

function Newsletter() {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    const value = email.trim()
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)
    if (!valid) {
      setError(t('Masukkan alamat email yang valid, contoh: nama@email.com.'))
      setStatus('error')
      return
    }
    setError('')
    setStatus('success')
  }

  return (
    <section className="section newsletter" aria-labelledby="newsletter-title">
      <div className="container">
        <Reveal className="newsletter__panel">
          <div className="newsletter__copy">
            <span className="eyebrow eyebrow--light">{t('Surat dari Studio')}</span>
            <h2 id="newsletter-title" className="section-title">
              {t('Menjadi yang {em}', { em: '' })}
              <em>{t('pertama tahu.')}</em>
            </h2>
            <p>
              {t('Akses awal ke koleksi terbatas, catatan perawatan, dan undangan acara privat di studio kami. Tanpa spam — hanya hal-hal yang layak dibuka.')}
            </p>
          </div>

          <div className="newsletter__form-wrap">
            {status === 'success' ? (
              <div className="newsletter__success" role="status">
                <span className="newsletter__success-icon" aria-hidden="true">
                  <Check size={22} strokeWidth={2} />
                </span>
                <div>
                  <strong>{t('Terima kasih, Anda sudah terdaftar.')}</strong>
                  <p>
                    {t('Kabar koleksi berikutnya akan kami kirim ke {email}.', { email: email.trim() })}
                  </p>
                  <button
                    type="button"
                    className="newsletter__reset"
                    onClick={() => {
                      setEmail('')
                      setStatus('idle')
                    }}
                  >
                    {t('Daftar dengan email lain')}
                  </button>
                </div>
              </div>
            ) : (
              <form className="newsletter__form" onSubmit={handleSubmit} noValidate>
                <label htmlFor="newsletter-email" className="newsletter__label">
                  {t('Alamat email')}
                </label>
                <div className={`newsletter__field${status === 'error' ? ' has-error' : ''}`}>
                  <input
                    id="newsletter-email"
                    type="email"
                    name="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="nama@email.com"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value)
                      if (status === 'error') {
                        setStatus('idle')
                        setError('')
                      }
                    }}
                    aria-invalid={status === 'error'}
                    aria-describedby={status === 'error' ? 'newsletter-error' : 'newsletter-hint'}
                  />
                  <button type="submit" className="btn btn--light newsletter__submit">
                    {t('Berlangganan')}
                    <ArrowRight size={17} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                </div>
                {status === 'error' ? (
                  <p className="newsletter__error" id="newsletter-error" role="alert">
                    {error}
                  </p>
                ) : (
                  <p className="newsletter__hint" id="newsletter-hint">
                    {t('Dengan berlangganan, Anda menyetujui Kebijakan Privasi kami.')}
                  </p>
                )}
              </form>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  )
}

export default function Home({
  wishlist,
  onToggleWishlist,
  onQuickView,
  onQuickAdd,
  onOpenInfo,
  onOpenArticle,
}) {
  const { t, isEn } = useI18n()
  const [activeTab, setActiveTab] = useState('all')
  const [testimonialIndex, setTestimonialIndex] = useState(0)
  const { products, getFeatured, getCount, getBySlug } = useCatalog()

  const featured = getFeatured()
  const allTabProducts =
    featured.length > 0
      ? featured
      : [...products]
          .sort(
            (a, b) =>
              Number(b.isBestseller) - Number(a.isBestseller) ||
              b.rating - a.rating ||
              b.reviews - a.reviews,
          )
          .slice(0, 8)
  const tabProducts =
    activeTab === 'all'
      ? allTabProducts
      : products
          .filter((product) => product.category === activeTab)
          .sort(
            (a, b) =>
              Number(b.isBestseller) - Number(a.isBestseller) ||
              b.rating - a.rating ||
              b.reviews - a.reviews,
          )
  const nocturne = getBySlug('nocturne-automatic-40')

  const featuredArticles = JOURNAL_ARTICLES.filter((article) => article.featured).slice(0, 3)
  const travelArticle = JOURNAL_ARTICLES.find((article) => article.id === 'pack-light')
  const testimonial = TESTIMONIALS[testimonialIndex]
  const activeTabLabel = activeTab === 'all' ? t('Semua Produk') : getCategoryLabel(activeTab, isEn)

  const showPrevTestimonial = () =>
    setTestimonialIndex((index) => (index - 1 + TESTIMONIALS.length) % TESTIMONIALS.length)
  const showNextTestimonial = () =>
    setTestimonialIndex((index) => (index + 1) % TESTIMONIALS.length)

  return (
    <>
      {/* ───────────────────────── HERO ───────────────────────── */}
      <section className="hero" aria-labelledby="hero-title">
        <div className="container hero__grid">
          <div className="hero__copy">
            <Reveal className="hero__eyebrow-wrap">
              <span className="eyebrow">
                <span className="eyebrow__line" aria-hidden="true" />
                {t('Koleksi Musim Ini — Vol. 04')}
              </span>
            </Reveal>
            <Reveal as="h1" id="hero-title" className="hero__title" delay={70}>
              Everyday,
              <br />
              made <em>extraordinary.</em>
            </Reveal>
            <Reveal as="p" className="hero__lead" delay={140}>
              {isEn
                ? 'From the watch that joins your first meeting to the bag that stays true on every journey — KANA designs accessories in small batches, with materials chosen to last.'
                : 'Dari jam tangan yang menemani rapat pertama hingga tas yang setia di setiap perjalanan — KANA merancang aksesori dalam jumlah kecil, dengan bahan yang dipilih untuk bertahan lama.'}
            </Reveal>
            <Reveal className="hero__cta" delay={200}>
              <a href="#/shop" className="btn btn--primary btn--lg">
                {t('Jelajahi Koleksi')}
                <ArrowUpRight size={19} strokeWidth={1.8} aria-hidden="true" />
              </a>
              <button
                type="button"
                className="link-arrow"
                onClick={() =>
                  document.getElementById('filosofi')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
              >
                {t('Kisah Kami')}
                <ChevronDown size={17} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </Reveal>
            <Reveal className="hero__proof" delay={260}>
              <span className="avatar-stack" aria-hidden="true">
                <span>NP</span>
                <span>BR</span>
                <span>KA</span>
                <span>
                  <Sparkles size={14} strokeWidth={2} />
                </span>
              </span>
              <span className="hero__proof-text">
                <Stars value={5} size={13} />
                <span>
                  <strong>4.9/5</strong> {t('dari 12.000+ pelanggan di seluruh Indonesia')}
                </span>
              </span>
            </Reveal>
          </div>

          <Reveal className="hero__visual" delay={120}>
            <figure className="hero__frame">
              <img
                src="/images/hero-travel.jpg"
                alt={t('Wanita mengenakan mantel biru, kacamata hitam, dan tas selempang pink di depan katedral')}
                fetchPriority="high"
                decoding="async"
              />
            </figure>

            <div className="hero__badge" aria-hidden="true">
              <svg viewBox="0 0 132 132" className="hero__badge-ring">
                <defs>
                  <path
                    id="hero-badge-path"
                    d="M66,66 m-48,0 a48,48 0 1,1 96,0 a48,48 0 1,1 -96,0"
                  />
                </defs>
                <text>
                  <textPath href="#hero-badge-path" startOffset="0%">
                    Handcrafted in small batches · Since 2016 · KANA Atelier ·
                  </textPath>
                </text>
              </svg>
              <Sparkles size={25} strokeWidth={1.5} />
            </div>

            <button
              type="button"
              className="hero__card"
              onClick={() => travelArticle && onOpenArticle(travelArticle)}
              aria-label={t('Baca panduan perjalanan: 7 aksesori untuk satu tas kabin')}
            >
              <span className="hero__card-thumb">
                <img src="/images/bag-teal.jpg" alt="" aria-hidden="true" loading="lazy" />
              </span>
              <span className="hero__card-text">
                <span className="hero__card-kicker">The Travel Edit</span>
                <span className="hero__card-title">{t('7 aksesori untuk satu tas kabin')}</span>
              </span>
              <span className="hero__card-arrow" aria-hidden="true">
                <ArrowUpRight size={18} strokeWidth={1.8} />
              </span>
            </button>

            <span className="hero__caption" aria-hidden="true">
              {t('Jakarta — 06.24 · Musim Hujan')}
            </span>
          </Reveal>
        </div>
      </section>

      {/* ───────────────────────── BENEFITS ───────────────────────── */}
      <section className="benefits" aria-label={t('Keunggulan belanja di KANA')}>
        <div className="container benefits__grid">
          {BENEFITS.map((benefit, index) => {
            const Icon = benefit.icon
            return (
              <Reveal key={benefit.title} className="benefit" delay={index * 60}>
                <span className="benefit__icon" aria-hidden="true">
                  <Icon size={21} strokeWidth={1.5} />
                </span>
                <span className="benefit__text">
                  <strong>{t(benefit.title)}</strong>
                  <span>{t(benefit.text)}</span>
                </span>
              </Reveal>
            )
          })}
        </div>
      </section>

      {/* ───────────────────────── MARQUEE ───────────────────────── */}
      <div className="marquee" aria-hidden="true">
        <div className="marquee__track">
          {[0, 1].map((group) => (
            <div className="marquee__group" key={group}>
              {MARQUEE_WORDS.map((word) => (
                <span className="marquee__item" key={`${group}-${word}`}>
                  {word}
                  <Sparkles size={15} strokeWidth={1.6} />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ───────────────────────── CATEGORIES ───────────────────────── */}
      <section className="section categories" id="kategori" aria-labelledby="categories-title">
        <div className="container">
          <SectionHead
            eyebrow={t('Kategori')}
            title={
              <span id="categories-title">
                {isEn ? (
                  <>
                    Find your <em>signature.</em>
                  </>
                ) : (
                  <>
                    Temukan <em>tanda tangan</em> Anda.
                  </>
                )}
              </span>
            }
            description={
              isEn
                ? 'Four categories, one design language: calm, functional, and made for everyday wear — not only special moments.'
                : 'Empat kategori, satu bahasa desain: tenang, fungsional, dan dibuat untuk dipakai setiap hari — bukan hanya untuk momen spesial.'
            }
          />
          <div className="categories__grid">
            {CATEGORY_ORDER.map((id, index) => (
              <CategoryCard
                key={id}
                category={CATEGORIES.find((cat) => cat.id === id)}
                index={index}
                count={getCount(id)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* ───────────────────────── BESTSELLERS ───────────────────────── */}
      <section className="section section--card bestsellers" aria-labelledby="bestsellers-title">
        <div className="container">
          <SectionHead
            eyebrow={t('Paling Dicari')}
            title={
              <span id="bestsellers-title">
                {isEn ? (
                  <>
                    Most loved, <em>this month.</em>
                  </>
                ) : (
                  <>
                    Paling dicintai, <em>bulan ini.</em>
                  </>
                )}
              </span>
            }
            description={
              isEn
                ? 'The pieces that keep returning to our shoppers’ bags — chosen from reviews, ratings, and stories from the homes that wear them.'
                : 'Potongan yang paling sering kembali ke tas pembeli kami — dipilih berdasarkan ulasan, rating, dan cerita dari rumah-rumah yang memakainya.'
            }
          />

          <Reveal className="filter-tabs" role="group" aria-label={t('Filter kategori produk unggulan')}>
            <button
              type="button"
              className={`filter-tab${activeTab === 'all' ? ' is-active' : ''}`}
              onClick={() => setActiveTab('all')}
              aria-pressed={activeTab === 'all'}
            >
              {t('Semua')}
            </button>
            {CATEGORIES.map((category) => (
              <button
                key={category.id}
                type="button"
                className={`filter-tab${activeTab === category.id ? ' is-active' : ''}`}
                onClick={() => setActiveTab(category.id)}
                aria-pressed={activeTab === category.id}
              >
                {t(category.label)}
              </button>
            ))}
          </Reveal>

          {tabProducts.length > 0 ? (
            <div className="products-grid products-grid--home">
              {tabProducts.map((product, index) => (
                <Reveal key={product.id} delay={(index % 4) * 70}>
                  <ProductCard
                    product={product}
                    wished={wishlist.includes(product.id)}
                    onToggleWishlist={onToggleWishlist}
                    onQuickView={onQuickView}
                    onQuickAdd={onQuickAdd}
                  />
                </Reveal>
              ))}
            </div>
          ) : (
            <div className="home-empty">
              <span className="eyebrow eyebrow--plain">{t('Belum ada produk')}</span>
              <h3>
                {t('Koleksi ini sedang')} <em>{t('disiapkan.')}</em>
              </h3>
              <p>
                {activeTab === 'all'
                  ? t('Belum ada produk unggulan yang tayang saat ini.')
                  : t('Belum ada produk yang tayang di kategori {label}.', { label: activeTabLabel })}{' '}
                {t('Jelajahi koleksi lainnya atau kembali lagi nanti.')}
              </p>
              <a href="#/shop" className="btn btn--outline">
                {t('Lihat Semua Produk')}
              </a>
            </div>
          )}

          <Reveal className="bestsellers__more">
            <a
              href={`#${activeTab === 'all' ? '/shop' : buildShopUrl({ category: activeTab })}`}
              className="btn btn--outline btn--lg"
            >
              {activeTab === 'all' ? t('Lihat Semua Produk') : t('Jelajahi {label}', { label: activeTabLabel })}
              <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
            </a>
          </Reveal>
        </div>
      </section>

      {/* ───────────────────────── NOCTURNE EDIT ───────────────────────── */}
      {nocturne ? (
      <section className="section nocturne" aria-labelledby="nocturne-title">
        <div className="container">
          <Reveal className="nocturne__panel">
            <div className="nocturne__copy">
              <span className="eyebrow eyebrow--light">{t('Edisi Terbatas — 50 Potong')}</span>
              <h2 id="nocturne-title" className="section-title section-title--light">
                The Nocturne <em>Edit.</em>
              </h2>
              <p>
                {isEn
                  ? 'Born from a fondness for long nights and unhurried details. The Nocturne Automatic 40 arrives with an ivory dial, gunmetal steel case, and hand-stitched espresso leather strap.'
                  : 'Lahir dari kegemaran pada malam yang panjang dan detail yang tak tergesa-gesa. Nocturne Automatic 40 hadir dengan dial gading, casing baja gunmetal, dan tali kulit espresso yang dijahit tangan.'}
              </p>
              <ul className="nocturne__specs">
                <li>{isEn ? '27-jewel automatic movement' : 'Gerakan otomatis 27 jewel'}</li>
                <li>{isEn ? 'Anti-reflective sapphire crystal' : 'Kristal safir anti-reflektif'}</li>
                <li>{isEn ? 'Hand-assembled & calibrated' : 'Dirakit & dikalibrasi dengan tangan'}</li>
              </ul>
              <div className="nocturne__actions">
                <a href={`#/product/${nocturne.slug}`} className="btn btn--light btn--lg">
                  {isEn ? 'Explore' : 'Jelajahi'} {nocturne.name}
                  <ArrowUpRight size={19} strokeWidth={1.8} aria-hidden="true" />
                </a>
                <a href="#/shop?category=watches" className="link-arrow link-arrow--light">
                  {isEn ? 'All watches' : 'Semua jam tangan'}
                  <ArrowRight size={17} strokeWidth={1.8} aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="nocturne__visual">
              <img
                src={nocturne.images[0]}
                alt={t('{name} — edisi terbatas KANA', { name: nocturne.name })}
                loading="lazy"
                decoding="async"
              />
              <div className="nocturne__tag">
                <span className="nocturne__tag-num">No. 01 / 50</span>
                <span className="nocturne__tag-price">{formatIDR(nocturne.price)}</span>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
      ) : null}

      {/* ───────────────────────── STORY / PHILOSOPHY ───────────────────────── */}
      <section className="section story" id="filosofi" aria-labelledby="story-title">
        <div className="container story__grid">
          <Reveal className="story__visual">
            <figure className="story__img story__img--main">
              <img
                src="/images/flatlay.jpg"
                alt={t('Flatlay tas kulit hitam KANA berisi jam tangan, kacamata, dan perhiasan')}
                loading="lazy"
                decoding="async"
              />
            </figure>
            <figure className="story__img story__img--sub">
              <img
                src="/images/watch-on-wrist.jpg"
                alt={t('Jam tangan otomatis KANA dikenakan di pergelangan tangan')}
                loading="lazy"
                decoding="async"
              />
            </figure>
            <div className="story__seal" aria-hidden="true">
              <span className="story__seal-num">12</span>
              <span className="story__seal-text">
                {t('pengrajin mitra')}
                <br />
                {t('di Indonesia')}
              </span>
            </div>
          </Reveal>

          <div className="story__copy">
            <Reveal>
              <span className="eyebrow">{isEn ? 'The KANA Philosophy' : 'Filosofi KANA'}</span>
              <h2 id="story-title" className="section-title">
                {isEn ? (
                  <>
                    Made in small batches. <em>Designed to last.</em>
                  </>
                ) : (
                  <>
                    Dibuat dalam jumlah kecil. <em>Dirancang untuk bertahan lama.</em>
                  </>
                )}
              </h2>
            </Reveal>
            <Reveal delay={80}>
              <p className="story__lead">
                {isEn
                  ? 'We do not believe in accessories thrown into a closet after one season. Every KANA product begins with long conversations between designers and artisans, then passes fourteen checkpoints before entering its box.'
                  : 'Kami tidak percaya pada aksesori yang dilempar ke lemari setelah satu musim. Setiap produk KANA lahir dari percakapan panjang antara desainer dan pengrajin, lalu melewati empat belas titik pemeriksaan sebelum masuk ke kotaknya.'}
              </p>
              <p>
                {isEn
                  ? 'Most of our materials come from suppliers who have worked with us since the first collection: full-grain cowhide from certified tanneries, recycled 925 sterling silver, and watch movements assembled in Bandung.'
                  : 'Sebagian besar bahan kami berasal dari pemasok yang sudah bekerja dengan kami sejak koleksi pertama: kulit sapi full-grain dari penyamakan bersertifikasi, perak sterling 925 daur ulang, dan gerakan jam yang dirakit di Bandung.'}
              </p>
            </Reveal>
            <Reveal className="story__stats" delay={140}>
              <div className="story__stat">
                <strong>100%</strong>
                <span>{isEn ? 'Selected full-grain leather, responsibly tanned' : 'Kulit full-grain pilihan, disamak ramah lingkungan'}</span>
              </div>
              <div className="story__stat">
                <strong>4.9/5</strong>
                <span>{isEn ? 'Average rating from 860+ verified reviews' : 'Rating rata-rata dari 860+ ulasan terverifikasi'}</span>
              </div>
              <div className="story__stat">
                <strong>{isEn ? '30 days' : '30 hari'}</strong>
                <span>{isEn ? 'No-questions returns and exchanges' : 'Retur dan penukaran tanpa pertanyaan'}</span>
              </div>
            </Reveal>
            <Reveal delay={200}>
              <button type="button" className="link-arrow" onClick={() => onOpenInfo('about')}>
                {isEn ? 'Read our story' : 'Baca cerita kami'}
                <ArrowUpRight size={17} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ───────────────────────── TESTIMONIALS ───────────────────────── */}
      <section className="section testimonials" aria-labelledby="testimonials-title">
        <div className="container testimonials__grid">
          <Reveal className="testimonials__intro">
            <span className="eyebrow">{isEn ? 'In Their Words' : 'Kata Mereka'}</span>
            <h2 id="testimonials-title" className="section-title">
              {isEn ? (
                <>
                  Worn every day, <em>loved for years.</em>
                </>
              ) : (
                <>
                  Dipakai setiap hari, <em>dicintai bertahun-tahun.</em>
                </>
              )}
            </h2>
            <p>
              {isEn
                ? 'Real reviews from shoppers who have brought KANA products into their routines.'
                : 'Ulasan asli dari pembeli yang sudah membawa produk KANA ke dalam rutinitas mereka.'}
            </p>
            <div className="testimonials__summary">
              <Stars value={5} size={15} />
              <span>
                <strong>{isEn ? '4.9 out of 5' : '4.9 dari 5'}</strong> · {isEn ? '860+ verified reviews' : '860+ ulasan terverifikasi'}
              </span>
            </div>
          </Reveal>

          <Reveal className="testimonials__slider" delay={120}>
            <span className="testimonials__mark" aria-hidden="true">
              &ldquo;
            </span>
            <div className="testimonials__viewport" aria-live="polite">
              <blockquote className="testimonial" key={testimonial.name}>
                <Stars value={5} size={15} />
                <p className="testimonial__quote">&ldquo;{t(testimonial.quote)}&rdquo;</p>
                <footer className="testimonial__author">
                  <span className="testimonial__avatar" aria-hidden="true">
                    {testimonial.initials}
                  </span>
                  <span className="testimonial__author-text">
                    <strong>{testimonial.name}</strong>
                    <span>{t(testimonial.meta)}</span>
                  </span>
                  {getBySlug(testimonial.productSlug) ? (
                    <a
                      href={`#/product/${testimonial.productSlug}`}
                      className="testimonial__product-link"
                    >
                      {isEn ? 'View product' : 'Lihat produk'}
                      <ArrowUpRight size={14} strokeWidth={1.8} aria-hidden="true" />
                    </a>
                  ) : null}
                </footer>
              </blockquote>
            </div>

            <div className="testimonials__controls">
              <div className="testimonials__dots" role="group" aria-label={t('Pilih ulasan')}>
                {TESTIMONIALS.map((item, index) => (
                  <button
                    key={item.name}
                    type="button"
                    className={`testimonials__dot${index === testimonialIndex ? ' is-active' : ''}`}
                    onClick={() => setTestimonialIndex(index)}
                    aria-label={t('Tampilkan ulasan {n} dari {total}: {name}', { n: index + 1, total: TESTIMONIALS.length, name: item.name })}
                    aria-current={index === testimonialIndex ? 'true' : undefined}
                  >
                    <span />
                  </button>
                ))}
              </div>
              <div className="testimonials__arrows">
                <span className="testimonials__counter" aria-hidden="true">
                  {String(testimonialIndex + 1).padStart(2, '0')} /{' '}
                  {String(TESTIMONIALS.length).padStart(2, '0')}
                </span>
                <button type="button" onClick={showPrevTestimonial} aria-label={t('Ulasan sebelumnya')}>
                  <ArrowLeft size={18} strokeWidth={1.7} aria-hidden="true" />
                </button>
                <button type="button" onClick={showNextTestimonial} aria-label={t('Ulasan berikutnya')}>
                  <ArrowRight size={18} strokeWidth={1.7} aria-hidden="true" />
                </button>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────────────────────── JOURNAL ───────────────────────── */}
      <section className="section section--card journal-teaser" aria-labelledby="journal-teaser-title">
        <div className="container">
          <SectionHead
            eyebrow={isEn ? 'Journal' : 'Jurnal'}
            title={
              <span id="journal-teaser-title">
                {isEn ? (
                  <>
                    Notes on style, <em>materials, and time.</em>
                  </>
                ) : (
                  <>
                    Catatan tentang gaya, <em>bahan, dan waktu.</em>
                  </>
                )}
              </span>
            }
            description={
              isEn
                ? 'Guides, behind-the-scenes stories, and short reflections from our studio — to help you choose and care for accessories more thoughtfully.'
                : 'Panduan, cerita di balik layar, dan refleksi singkat dari studio kami — untuk membantu Anda memilih dan merawat aksesori dengan lebih sadar.'
            }
          />

          <div className="journal-grid">
            {featuredArticles.map((article, index) => (
              <Reveal key={article.id} as="article" className="journal-card" delay={index * 90}>
                <div className="journal-card__media">
                  <img src={article.image} alt={t(article.title)} loading="lazy" decoding="async" />
                  <span className="journal-card__tag">{t(article.category)}</span>
                </div>
                <div className="journal-card__body">
                  <div className="journal-card__meta">
                    <span>{t(article.date)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t('{n} baca', { n: article.readTime })}</span>
                  </div>
                  <h3 className="journal-card__title">
                    <button type="button" onClick={() => onOpenArticle(article)}>
                      {t(article.title)}
                    </button>
                  </h3>
                  <p className="journal-card__excerpt">{t(article.excerpt)}</p>
                  <button type="button" className="link-arrow journal-card__more" onClick={() => onOpenArticle(article)}>
                    {t('Baca artikel')}
                    <ArrowUpRight size={16} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal className="journal-teaser__more">
            <a href="#/journal" className="btn btn--outline">
              {isEn ? 'View All Articles' : 'Lihat Semua Artikel'}
              <ArrowRight size={17} strokeWidth={1.8} aria-hidden="true" />
            </a>
          </Reveal>
        </div>
      </section>

      <Newsletter />
    </>
  )
}
