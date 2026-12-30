import {
  ArrowUpRight,
  BadgeCheck,
  BellOff,
  BellRing,
  CheckCheck,
  LoaderCircle,
  PackageCheck,
  RefreshCw,
  Tag,
  X,
} from 'lucide-react'
import { useEscape, useFocusTrap } from '../hooks'
import { formatOrderDateTime } from '../lib/orders'
import { useI18n } from '../context/I18nContext'

const KIND_ICONS = {
  order_status: PackageCheck,
  stock_ready: BellRing,
  price_drop: Tag,
  passport: BadgeCheck,
}

function NotificationIcon({ kind }) {
  const Icon = KIND_ICONS[kind] || PackageCheck
  return <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
}

export default function NotificationsDrawer({
  items = [],
  unread = 0,
  loading = false,
  error = '',
  onClose,
  onRead,
  onReadAll,
  onRetry,
}) {
  useEscape(onClose)
  const trapRef = useFocusTrap(true)
  const { t, isEn } = useI18n()
  const showSkeleton = loading && items.length === 0

  return (
    <div className="overlay-root overlay-root--drawer">
      <div className="overlay-backdrop" onClick={onClose} aria-hidden="true" />
      <aside
        ref={trapRef}
        className="drawer drawer--right drawer--notif"
        role="dialog"
        aria-modal="true"
        aria-labelledby="notif-title"
        tabIndex={-1}
      >
        <header className="drawer__head">
          <div className="drawer__title-wrap">
            <h2 id="notif-title" className="drawer__title">
              {t('Notifikasi')}
            </h2>
            <span className="drawer__count" aria-live="polite">
              {unread > 0 ? t('{n} belum dibaca', { n: unread }) : t('{n} notifikasi', { n: items.length })}
            </span>
          </div>
          <button
            type="button"
            className="overlay-close"
            onClick={onClose}
            aria-label={t('Tutup notifikasi')}
            data-autofocus
          >
            <X size={21} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </header>

        {items.length > 0 ? (
          <div className="notif-toolbar">
            <p>{t('Kabar terbaru seputar pesanan, stok, harga, dan paspor produk Anda.')}</p>
            <button
              type="button"
              className="btn btn--ghost btn--sm notif-toolbar__all"
              onClick={onReadAll}
              disabled={unread === 0}
            >
              <CheckCheck size={15} strokeWidth={1.9} aria-hidden="true" />
              {t('Tandai semua dibaca')}
            </button>
          </div>
        ) : null}

        {showSkeleton ? (
          <div className="drawer__body notif-skeleton" role="status" aria-live="polite" aria-busy="true">
            {[0, 1, 2].map((index) => (
              <div key={index} className="notif-skeleton__item" aria-hidden="true">
                <span className="notif-skeleton__icon" />
                <span className="notif-skeleton__lines">
                  <span className="order-skeleton__bar order-skeleton__bar--medium" />
                  <span className="order-skeleton__bar order-skeleton__bar--wide" />
                </span>
              </div>
            ))}
            <p className="order-skeleton__label">
              <LoaderCircle size={15} strokeWidth={2} className="spin" aria-hidden="true" />
              {t('Memuat notifikasi…')}
            </p>
          </div>
        ) : error && items.length === 0 ? (
          <div className="drawer__empty">
            <span className="drawer__empty-icon" aria-hidden="true">
              <BellOff size={30} strokeWidth={1.3} />
            </span>
            <h3>{t('Notifikasi belum dapat dimuat')}</h3>
            <p role="alert">{t(error)}</p>
            <button type="button" className="btn btn--primary" onClick={onRetry}>
              <RefreshCw size={16} strokeWidth={1.9} aria-hidden="true" />
              {t('Coba Lagi')}
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="drawer__empty">
            <span className="drawer__empty-icon" aria-hidden="true">
              <BellOff size={30} strokeWidth={1.3} />
            </span>
            <h3>{t('Belum ada notifikasi')}</h3>
            <p>
              {t('Kami akan memberi kabar di sini saat status pesanan berubah, produk yang Anda tunggu kembali tersedia, atau harga yang Anda pantau turun.')}
            </p>
          </div>
        ) : (
          <div className="drawer__body drawer__body--notif">
            {error ? (
              <div className="account-inline-alert notif-inline-alert" role="alert">
                <span>{error}</span>
              </div>
            ) : null}
            <ul className="notif-list" aria-label={t('Daftar notifikasi')}>
              {items.map((item) => {
                const className = `notif-item${item.read ? '' : ' is-unread'} notif-item--${item.kind}`
                const inner = (
                  <>
                    <span className="notif-item__icon">
                      <NotificationIcon kind={item.kind} />
                    </span>
                    <span className="notif-item__body">
                      <span className="notif-item__top">
                        <strong>{t(item.title)}</strong>
                        {!item.read ? <span className="notif-item__dot" aria-hidden="true" /> : null}
                      </span>
                      <span className="notif-item__message">{t(item.message)}</span>
                      <time className="notif-item__time" dateTime={item.createdAt}>
                        {formatOrderDateTime(item.createdAt, isEn ? 'en-US' : 'id-ID')}
                      </time>
                    </span>
                    {item.link ? (
                      <ArrowUpRight
                        size={16}
                        strokeWidth={1.8}
                        aria-hidden="true"
                        className="notif-item__arrow"
                      />
                    ) : null}
                  </>
                )

                return (
                  <li key={item.id}>
                    {item.link ? (
                      <a
                        href={`#${item.link}`}
                        className={className}
                        onClick={() => {
                          if (!item.read) onRead(item)
                          onClose()
                        }}
                        aria-label={`${item.read ? '' : `${t('Belum dibaca:')} `}${t(item.title)}. ${t(item.message)}`}
                      >
                        {inner}
                      </a>
                    ) : (
                      <button
                        type="button"
                        className={className}
                        onClick={() => {
                          if (!item.read) onRead(item)
                        }}
                      >
                        {inner}
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
            <p className="notif-foot">
              {t('Notifikasi diperbarui otomatis di dalam aplikasi. Email dan WhatsApp untuk setiap perubahan pesanan hanya disimulasikan — buka')}{' '}
              <a href="#/akun?bagian=notifikasi" onClick={onClose}>
                {t('Akun Saya → Email & WhatsApp')}
              </a>{' '}
              {t('untuk melihat kotak keluarnya. Tidak ada pesan nyata yang dikirim.')}
            </p>
          </div>
        )}
      </aside>
    </div>
  )
}
