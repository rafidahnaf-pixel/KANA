import { X } from 'lucide-react'
import { useEscape, useFocusTrap } from '../hooks'
import ProductPurchase from './ProductPurchase'
import { useI18n } from '../context/I18nContext'

export default function QuickView({
  product,
  wished,
  onClose,
  onAdd,
  onToggleWishlist,
  onWatchToggle,
  watches,
  sizes,
}) {
  useEscape(onClose)
  const trapRef = useFocusTrap(true)
  const { t } = useI18n()

  return (
    <div className="modal-root modal-root--quick">
      <div className="overlay-backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={trapRef}
        className="quickview"
        role="dialog"
        aria-modal="true"
        aria-label={t('Lihat cepat {name}', { name: product.name })}
        tabIndex={-1}
      >
        <button
          type="button"
          className="overlay-close quickview__close"
          onClick={onClose}
          aria-label={t('Tutup lihat cepat')}
          data-autofocus
        >
          <X size={20} strokeWidth={1.8} aria-hidden="true" />
        </button>

        <div className="quickview__media">
          <img src={product.images[0]} alt={product.name} decoding="async" />
          <span className="quickview__hint">{t('Lihat cepat')}</span>
        </div>

        <div className="quickview__content">
          <ProductPurchase
            product={product}
            variant="quick"
            wished={wished}
            onAdd={onAdd}
            onToggleWishlist={onToggleWishlist}
            onWatchToggle={onWatchToggle}
            watches={watches}
            sizes={sizes}
            onViewDetails={onClose}
          />
        </div>
      </div>
    </div>
  )
}
