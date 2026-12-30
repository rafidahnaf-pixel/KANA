import { AlertTriangle, LoaderCircle, X } from 'lucide-react'
import { useEscape, useFocusTrap } from '../hooks'
import { classNames } from '../lib/utils'
import { useI18n } from '../context/I18nContext'

export default function ConfirmDialog({
  id = 'confirm',
  eyebrow,
  title,
  description,
  confirmLabel,
  cancelLabel,
  busy = false,
  busyLabel,
  tone = 'danger',
  icon: Icon = AlertTriangle,
  onConfirm,
  onCancel,
}) {
  const { t } = useI18n()
  const requestCancel = () => {
    if (busy) return
    onCancel()
  }
  useEscape(requestCancel)
  const trapRef = useFocusTrap(true)

  return (
    <div className="modal-root modal-root--confirm">
      <div className="overlay-backdrop" onClick={requestCancel} aria-hidden="true" />
      <div
        ref={trapRef}
        className={classNames('confirm', `confirm--${tone}`, busy && 'is-busy')}
        role="alertdialog"
        aria-modal="true"
        aria-busy={busy || undefined}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-desc`}
        tabIndex={-1}
      >
        <button
          type="button"
          className="overlay-close confirm__close"
          onClick={requestCancel}
          aria-label={t('Tutup dialog')}
          disabled={busy}
          data-autofocus
        >
          <X size={19} strokeWidth={1.8} aria-hidden="true" />
        </button>

        <span className="confirm__icon" aria-hidden="true">
          <Icon size={24} strokeWidth={1.6} />
        </span>
        <span className="eyebrow eyebrow--plain">{t(eyebrow || 'Konfirmasi')}</span>
        <h2 id={`${id}-title`} className="confirm__title">
          {t(title || '')}
        </h2>
        <div id={`${id}-desc`} className="confirm__text">
          {description}
        </div>

        <div className="confirm__actions">
          <button type="button" className="btn btn--outline" onClick={requestCancel} disabled={busy}>
            {t(cancelLabel || 'Batal')}
          </button>
          <button
            type="button"
            className={classNames('btn', tone === 'danger' ? 'btn--danger' : 'btn--primary')}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? (
              <>
                <LoaderCircle size={17} strokeWidth={2} className="spin" aria-hidden="true" />
                {t(busyLabel || 'Memproses…')}
              </>
            ) : (
              t(confirmLabel || 'Hapus')
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
