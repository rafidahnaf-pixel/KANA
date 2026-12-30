import { ArrowLeft, ArrowUpRight, X } from 'lucide-react'
import { useEscape, useFocusTrap } from '../hooks'
import { useI18n } from '../context/I18nContext'

export function ArticleModal({ article, onClose }) {
  useEscape(onClose)
  const trapRef = useFocusTrap(true)
  const { t } = useI18n()

  return (
    <div className="modal-root modal-root--article">
      <div className="overlay-backdrop" onClick={onClose} aria-hidden="true" />
      <article
        ref={trapRef}
        className="article-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="article-modal-title"
        tabIndex={-1}
      >
        <button
          type="button"
          className="overlay-close overlay-close--float"
          onClick={onClose}
          aria-label={t('Tutup artikel')}
          data-autofocus
        >
          <X size={21} strokeWidth={1.8} aria-hidden="true" />
        </button>

        <div className="article-modal__scroll">
          <div className="article-modal__hero">
            <img src={article.image} alt={article.title} decoding="async" />
          </div>

          <div className="article-modal__content">
            <span className="eyebrow">
              {t('Jurnal KANA')} — {t(article.category)}
            </span>
            <h2 id="article-modal-title" className="article-modal__title">
              {t(article.title)}
            </h2>
            <div className="article-modal__meta">
              <span>{t(article.date)}</span>
              <span aria-hidden="true">·</span>
              <span>{t('{n} baca', { n: article.readTime })}</span>
              <span aria-hidden="true">·</span>
              <span>{t('Oleh Tim Studio KANA')}</span>
            </div>

            <div className="article-modal__body">
              <p className="article-modal__lead">{t(article.excerpt)}</p>
              {article.content.map((block, index) => {
                if (block.type === 'h') {
                  return (
                    <h3 key={index} className="article-modal__heading">
                      {t(block.text)}
                    </h3>
                  )
                }
                if (block.type === 'quote') {
                  return (
                    <blockquote key={index} className="article-modal__quote">
                      &ldquo;{t(block.text)}&rdquo;
                    </blockquote>
                  )
                }
                return (
                  <p key={index} className="article-modal__paragraph">
                    {t(block.text)}
                  </p>
                )
              })}
            </div>

            <div className="article-modal__footer">
              <button type="button" className="btn btn--outline" onClick={onClose}>
                <ArrowLeft size={17} strokeWidth={1.8} aria-hidden="true" />
                {t('Kembali ke Jurnal')}
              </button>
              <a href="#/shop" className="btn btn--primary" onClick={onClose}>
                {t('Jelajahi Koleksi')}
                <ArrowUpRight size={17} strokeWidth={1.8} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </article>
    </div>
  )
}

export function InfoModal({ page, onClose }) {
  useEscape(onClose)
  const trapRef = useFocusTrap(true)
  const { t } = useI18n()

  return (
    <div className="modal-root modal-root--info">
      <div className="overlay-backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={trapRef}
        className="info-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="info-modal-title"
        tabIndex={-1}
      >
        <header className="info-modal__head">
          <div>
            <span className="eyebrow">{t(page.eyebrow)}</span>
            <h2 id="info-modal-title">{t(page.title)}</h2>
          </div>
          <button
            type="button"
            className="overlay-close"
            onClick={onClose}
            aria-label={t('Tutup informasi')}
            data-autofocus
          >
            <X size={21} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </header>

        <div className="info-modal__body">
          {page.sections.map((section, index) => (
            <section key={section.heading} className="info-modal__section">
              <h3>
                <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                {t(section.heading)}
              </h3>
              {section.body.map((paragraph) => (
                <p key={paragraph}>{t(paragraph)}</p>
              ))}
            </section>
          ))}
        </div>

        <footer className="info-modal__foot">
          <span>{t('Terakhir diperbarui: Desember 2026')}</span>
          <button type="button" className="btn btn--outline btn--sm" onClick={onClose}>
            {t('Tutup')}
          </button>
        </footer>
      </div>
    </div>
  )
}
