import { Check, X } from 'lucide-react'

export default function Toast({ toast, onDismiss }) {
  return (
    <div className="toast" role="status" aria-live="polite">
      <span className="toast__icon" aria-hidden="true">
        <Check size={15} strokeWidth={2.3} />
      </span>
      <span className="toast__message">{toast.message}</span>
      {toast.actionLabel && toast.onAction ? (
        <button
          type="button"
          className="toast__action"
          onClick={() => {
            toast.onAction()
            onDismiss()
          }}
        >
          {toast.actionLabel}
        </button>
      ) : null}
      <button type="button" className="toast__close" onClick={onDismiss} aria-label="Tutup notifikasi">
        <X size={15} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  )
}
