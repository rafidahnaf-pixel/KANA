import { ArrowUpRight } from 'lucide-react'
import Reveal from './Reveal'
import { JOURNAL_ARTICLES } from '../data/content'
import { useI18n } from '../context/I18nContext'

function JournalCard({ article, onOpen, delay = 0 }) {
  const { t } = useI18n()
  return (
    <Reveal as="article" className="journal-card" delay={delay}>
      <div className="journal-card__media">
        <button
          type="button"
          className="journal-card__media-btn"
          onClick={() => onOpen(article)}
          aria-label={t('Baca artikel: {title}', { title: t(article.title) })}
          tabIndex={-1}
        >
          <img src={article.image} alt={article.title} loading="lazy" decoding="async" />
        </button>
        <span className="journal-card__tag">{t(article.category)}</span>
      </div>
      <div className="journal-card__body">
        <div className="journal-card__meta">
          <span>{t(article.date)}</span>
          <span aria-hidden="true">·</span>
          <span>{t('{n} baca', { n: article.readTime })}</span>
        </div>
        <h3 className="journal-card__title">
          <button type="button" onClick={() => onOpen(article)}>
            {t(article.title)}
          </button>
        </h3>
        <p className="journal-card__excerpt">{t(article.excerpt)}</p>
        <button type="button" className="link-arrow journal-card__more" onClick={() => onOpen(article)}>
          {t('Baca artikel')}
          <ArrowUpRight size={16} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>
    </Reveal>
  )
}

export default function Journal({ onOpenArticle, onOpenInfo }) {
  const { t } = useI18n()
  const [featured, ...rest] = JOURNAL_ARTICLES

  return (
    <div className="journal-page">
      <div className="journal-page__hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <a href="#/">{t('Beranda')}</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{t('Jurnal')}</span>
          </nav>
          <div className="journal-page__hero-row">
            <div>
              <span className="eyebrow">{t('Jurnal KANA')}</span>
              <h1 className="shop__title">
                {t('Catatan tentang gaya,')} <em>{t('bahan, dan waktu.')}</em>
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
            <img src={featured.image} alt={t(featured.title)} decoding="async" />
          </div>
          <div className="journal-featured__body">
            <div className="journal-card__meta">
              <span className="journal-featured__tag">{t(featured.category)}</span>
              <span>{t(featured.date)}</span>
              <span aria-hidden="true">·</span>
              <span>{t('{n} baca', { n: featured.readTime })}</span>
            </div>
            <h2>{t(featured.title)}</h2>
            <p>{t(featured.excerpt)}</p>
            <button type="button" className="btn btn--primary" onClick={() => onOpenArticle(featured)}>
              {t('Baca Artikel')}
              <ArrowUpRight size={18} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        </Reveal>

        <div className="section-head journal-page__grid-head">
          <Reveal className="section-head__main">
            <span className="eyebrow">{t('Artikel Lainnya')}</span>
            <h2 className="section-title">
              {t('Untuk dibaca')} <em>{t('perlahan.')}</em>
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
            <span className="eyebrow eyebrow--light">{t('Masih ada pertanyaan?')}</span>
            <h2>{t('Tim kami siap membantu memilih.')}</h2>
          </div>
          <div className="journal-page__cta-actions">
            <a href="#/shop" className="btn btn--light">
              {t('Jelajahi Koleksi')}
              <ArrowUpRight size={17} strokeWidth={1.8} aria-hidden="true" />
            </a>
            <button type="button" className="btn btn--ghost-light" onClick={() => onOpenInfo('contact')}>
              {t('Hubungi Kami')}
            </button>
          </div>
        </Reveal>
      </div>
    </div>
  )
}
