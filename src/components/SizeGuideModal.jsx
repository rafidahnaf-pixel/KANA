import { Ruler, X } from 'lucide-react'
import { useEscape, useFocusTrap } from '../hooks'
import { SIZE_GUIDES, SIZE_GUIDES_EN } from '../data/variants'
import { useI18n } from '../context/I18nContext'

/* Panduan ukuran khusus jam tangan, cincin, gelang, dan kalung.
   Dibuka dari pemilih ukuran di halaman produk maupun Quick View. */
export default function SizeGuideModal({ guideKey, productName = '', recommended = null, selected = '', onClose }) {
  useEscape(onClose)
  const trapRef = useFocusTrap(true)
  const { t, isEn } = useI18n()
  const guide = (isEn ? SIZE_GUIDES_EN[guideKey] : SIZE_GUIDES[guideKey]) || SIZE_GUIDES[guideKey]
  if (!guide) return null

  return (
    <div className="modal-root modal-root--info size-guide-root">
      <div className="overlay-backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={trapRef}
        className="info-modal size-guide-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="size-guide-title"
        tabIndex={-1}
      >
        <header className="info-modal__head">
          <div>
            <span className="eyebrow">
              <Ruler size={13} strokeWidth={1.8} aria-hidden="true" /> {t('Panduan Ukuran')}
            </span>
            <h2 id="size-guide-title">{guide.title}</h2>
            {productName ? <p className="size-guide__product">{productName}</p> : null}
          </div>
          <button
            type="button"
            className="overlay-close"
            onClick={onClose}
            aria-label={t('Tutup panduan ukuran')}
            data-autofocus
          >
            <X size={21} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </header>

        <div className="info-modal__body size-guide__body">
          <p className="size-guide__intro">{guide.intro}</p>

          {recommended?.value ? (
            <div className="size-guide__recommend" role="note">
              <strong>
                {t('Disarankan untuk Anda')}: {recommended.value}
              </strong>
              <span>{isEn ? recommended.reasonEn || recommended.reason || '' : recommended.reason || ''}</span>
            </div>
          ) : null}

          <section className="size-guide__section">
            <h3>{t('Cara mengukur di rumah')}</h3>
            <ol className="size-guide__steps">
              {guide.howTo.map((step, index) => (
                <li key={index}>
                  <span aria-hidden="true">{index + 1}</span>
                  <p>{step}</p>
                </li>
              ))}
            </ol>
          </section>

          {guide.tables.map((table) => (
            <section key={table.caption} className="size-guide__section">
              <h3>{table.caption}</h3>
              <div className="size-guide__table-wrap" tabIndex={0} role="region" aria-label={table.caption}>
                <table className="size-guide__table">
                  <thead>
                    <tr>
                      {table.head.map((cell) => (
                        <th key={cell} scope="col">
                          {cell}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((row, rowIndex) => (
                      <tr
                        key={rowIndex}
                        className={
                          row.some((cell) => cell === selected) ||
                          (selected === '45 cm' && guideKey === 'necklace' && row[0] === '45 cm') ||
                          (selected === '18 cm' && guideKey === 'watch' && row[2]?.includes('18'))
                            ? 'is-selected'
                            : undefined
                        }
                      >
                        {row.map((cell, cellIndex) => (
                          <td key={cellIndex}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}

          <p className="size-guide__tip">
            <strong>{t('Tips')}:</strong> {guide.tip}
          </p>
        </div>

        <footer className="info-modal__foot">
          <span>{t('Ukuran dapat ditukar dalam 30 hari.')}</span>
          <button type="button" className="btn btn--primary btn--sm" onClick={onClose}>
            {t('Paham, tutup panduan')}
          </button>
        </footer>
      </div>
    </div>
  )
}
