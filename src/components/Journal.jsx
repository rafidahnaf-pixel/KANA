import { ArrowUpRight } from 'lucide-react'
import Reveal from './Reveal'
import { JOURNAL_ARTICLES } from '../data/content'

function JournalCard({ article, onOpen, delay = 0 }) {
  return (
    <Reveal as="article" className="journal-card" delay={delay}>
      <div className="journal-card__media">
        <button
          type="button"
          className="journal-card__media-btn"
          onClick={() => onOpen(article)}
          aria-label={`Baca artikel: ${article.title}`}
          tabIndex={-1}
        >
          <img src={article.image} alt={article.title} loading="lazy" decoding="async" />
        </button>
        <span className="journal-card__tag">{article.category}</span>
      </div>
      <div className="journal-card__body">
        <div className="journal-card__meta">
          <span>{article.date}</span>
          <span aria-hidden="true">·</span>
          <span>{article.readTime} baca</span>
        </div>
        <h3 className="journal-card__title">
          <button type="button" onClick={() => onOpen(article)}>
            {article.title}
          </button>
        </h3>
        <p className="journal-card__excerpt">{article.excerpt}</p>
        <button type="button" className="link-arrow journal-card__more" onClick={() => onOpen(article)}>
          Baca artikel
          <ArrowUpRight size={16} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>
    </Reveal>
  )
}

export default function Journal({ onOpenArticle, onOpenInfo }) {
  const [featured, ...rest] = JOURNAL_ARTICLES

  return (
    <div className="journal-page">
      <div className="journal-page__hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <a href="#/">Beranda</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Jurnal</span>
          </nav>
          <div className="journal-page__hero-row">
            <div>
              <span className="eyebrow">Jurnal KANA</span>
              <h1 className="shop__title">
                Catatan tentang gaya, <em>bahan, dan waktu.</em>
              </h1>
            </div>
            <p className="shop__desc">
              Panduan praktis, cerita di balik layar, dan refleksi singkat dari studio kami — untuk
              membantu Anda memilih, merawat, dan menikmati aksesori dengan lebih sadar.
            </p>
          </div>
        </div>
      </div>

      <div className="container journal-page__content">
        <Reveal as="article" className="journal-featured">
          <div className="journal-featured__media">
            <img src={featured.image} alt={featured.title} decoding="async" />
          </div>
          <div className="journal-featured__body">
            <div className="journal-card__meta">
              <span className="journal-featured__tag">{featured.category}</span>
              <span>{featured.date}</span>
              <span aria-hidden="true">·</span>
              <span>{featured.readTime} baca</span>
            </div>
            <h2>{featured.title}</h2>
            <p>{featured.excerpt}</p>
            <button type="button" className="btn btn--primary" onClick={() => onOpenArticle(featured)}>
              Baca Artikel
              <ArrowUpRight size={18} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        </Reveal>

        <div className="section-head journal-page__grid-head">
          <Reveal className="section-head__main">
            <span className="eyebrow">Artikel Lainnya</span>
            <h2 className="section-title">
              Untuk dibaca <em>perlahan.</em>
            </h2>
          </Reveal>
        </div>

        <div className="journal-grid journal-grid--archive">
          {rest.map((article, index) => (
            <JournalCard key={article.id} article={article} onOpen={onOpenArticle} delay={(index % 3) * 80} />
          ))}
        </div>

        <Reveal className="journal-page__cta">
          <div>
            <span className="eyebrow eyebrow--light">Masih ada pertanyaan?</span>
            <h2>Tim kami siap membantu memilih.</h2>
          </div>
          <div className="journal-page__cta-actions">
            <a href="#/shop" className="btn btn--light">
              Jelajahi Koleksi
              <ArrowUpRight size={17} strokeWidth={1.8} aria-hidden="true" />
            </a>
            <button type="button" className="btn btn--ghost-light" onClick={() => onOpenInfo('contact')}>
              Hubungi Kami
            </button>
          </div>
        </Reveal>
      </div>
    </div>
  )
}
