import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Gift,
  LoaderCircle,
  LockKeyhole,
  Package,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  XCircle,
} from 'lucide-react'
import { api } from '../lib/api'
import { formatLongDate, getWarrantyInfo } from '../lib/fit'
import { formatIDR } from '../lib/utils'
import { getCategoryLabel } from '../data/products'
import { formatOrderDateTime, getOrderStatusMeta } from '../lib/orders'

const TRACK_ICONS = {
  processing: Clock3,
  packed: Package,
  shipped: Truck,
  completed: CheckCircle2,
  cancelled: XCircle,
}

/** Mengambil satu sumber daya publik (GET) beserta status muat, galat, dan coba lagi. */
function useRemote(path) {
  const [version, setVersion] = useState(0)
  const [state, setState] = useState({ path: null, loading: true, error: '', status: 0, data: null })

  useEffect(() => {
    let active = true
    setState({ path, loading: true, error: '', status: 0, data: null })
    api
      .get(path)
      .then((data) => {
        if (active) setState({ path, loading: false, error: '', status: 200, data })
      })
      .catch((error) => {
        if (active) {
          setState({
            path,
            loading: false,
            error: error?.message || 'Data belum dapat dimuat. Silakan coba lagi.',
            status: error?.status || 0,
            data: null,
          })
        }
      })
    return () => {
      active = false
    }
  }, [path, version])

  return {
    loading: state.path !== path || state.loading,
    error: state.error,
    status: state.status,
    data: state.data,
    retry: () => setVersion((value) => value + 1),
  }
}

function FeatureLoading({ label }) {
  return (
    <div className="feature-state" role="status" aria-live="polite" aria-busy="true">
      <span className="feature-state__icon feature-state__icon--loading" aria-hidden="true">
        <LoaderCircle size={28} strokeWidth={1.7} className="spin" />
      </span>
      <p>{label}</p>
    </div>
  )
}

function FeatureError({ eyebrow, title, message, children, onRetry }) {
  return (
    <div className="feature-state feature-state--error" role="alert">
      <span className="feature-state__icon feature-state__icon--error" aria-hidden="true">
        <AlertCircle size={28} strokeWidth={1.6} />
      </span>
      <span className="eyebrow eyebrow--plain">{eyebrow}</span>
      <h1 className="feature-state__title">{title}</h1>
      <p>{message}</p>
      <div className="feature-state__actions">
        {onRetry ? (
          <button type="button" className="btn btn--primary" onClick={onRetry}>
            <RefreshCw size={16} strokeWidth={1.9} aria-hidden="true" />
            Coba Lagi
          </button>
        ) : null}
        {children}
      </div>
    </div>
  )
}

function FeatureCrumb({ current }) {
  return (
    <nav className="breadcrumb feature-page__crumb" aria-label="Breadcrumb">
      <a href="#/">Beranda</a>
      <span aria-hidden="true">/</span>
      <span aria-current="page">{current}</span>
    </nav>
  )
}

/* ══════════════════════════════════════════════════════════════
   Paspor Produk — verifikasi publik berdasarkan kode acak
   ══════════════════════════════════════════════════════════════ */

function PassportView({ passport }) {
  const warranty = getWarrantyInfo(passport)
  const voided = warranty.state === 'void'
  const specs = Array.isArray(passport.specs) ? passport.specs : []
  const StatusIcon =
    warranty.state === 'active'
      ? ShieldCheck
      : warranty.state === 'void'
        ? XCircle
        : warranty.state === 'expired'
          ? Clock3
          : AlertCircle

  return (
    <div className="passport-view">
      <header className="feature-head">
        <span className="eyebrow">
          <BadgeCheck size={14} strokeWidth={1.9} aria-hidden="true" />
          Keaslian &amp; Garansi
        </span>
        <h1 className="feature-title">
          Paspor Produk <em>KANA.</em>
        </h1>
        <p className="feature-lead">
          Setiap unit yang dibeli memiliki paspor digital dengan kode acak unik — bukti keaslian sekaligus
          catatan garansi dan panduan perawatan.
        </p>
      </header>

      <div className="passport-view__grid">
        <article
          className={`passport-card${voided ? ' is-void' : ''}`}
          aria-label={`Paspor produk ${passport.productName}`}
        >
          <div className="passport-card__top">
            <span className="passport-card__brand">KANA</span>
            <span className="passport-card__doc">Paspor Produk · Atelier Aksesori</span>
          </div>
          <div className="passport-card__media">
            {passport.image ? (
              <img src={passport.image} alt={passport.productName} decoding="async" />
            ) : null}
          </div>
          <div className="passport-card__body">
            <span className="passport-card__kicker">
              {getCategoryLabel(passport.category)}
              {passport.color ? ` · ${passport.color}` : ''}
            </span>
            <h2 className="passport-card__name">{passport.productName}</h2>
            <code className="passport-card__code">{passport.code}</code>
            <div className="passport-card__meta">
              <span>Diterbitkan {formatLongDate(passport.purchasedAt)}</span>
              <span className={`passport-card__seal${warranty.active ? ' is-active' : ''}`}>
                {warranty.active ? 'Terverifikasi' : voided ? 'Dinonaktifkan' : 'Garansi Berakhir'}
              </span>
            </div>
          </div>
          {voided ? <span className="passport-card__stamp">DINONAKTIFKAN</span> : null}
        </article>

        <div className="passport-view__details">
          <div className={`passport-status passport-status--${warranty.state}`} role="status">
            <span className="passport-status__icon" aria-hidden="true">
              <StatusIcon size={22} strokeWidth={1.8} />
            </span>
            <div>
              <strong>{warranty.label}</strong>
              <p>{warranty.detail}</p>
            </div>
          </div>

          <dl className="passport-facts">
            <div>
              <dt>Produk</dt>
              <dd>{passport.productName}</dd>
            </div>
            <div>
              <dt>Warna</dt>
              <dd>{passport.color || '—'}</dd>
            </div>
            <div>
              <dt>Tanggal pembelian</dt>
              <dd>{formatLongDate(passport.purchasedAt)}</dd>
            </div>
            <div>
              <dt>Masa garansi</dt>
              <dd>{passport.warrantyMonths} bulan</dd>
            </div>
            <div className="passport-facts__wide">
              <dt>Garansi berlaku hingga</dt>
              <dd>
                <CalendarDays size={15} strokeWidth={1.8} aria-hidden="true" />
                {formatLongDate(passport.warrantyEndsAt)}
              </dd>
            </div>
          </dl>

          {warranty.state === 'active' || warranty.state === 'expired' ? (
            <div className="passport-warranty">
              <div className="passport-warranty__head">
                <span>Masa garansi terpakai</span>
                <strong>{warranty.progress}%</strong>
              </div>
              <div
                className="passport-warranty__track"
                role="progressbar"
                aria-label="Masa garansi terpakai"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={warranty.progress}
              >
                <span style={{ width: `${warranty.progress}%` }} />
              </div>
              {warranty.state === 'active' ? (
                <p>
                  Tersisa <strong>{warranty.daysLeft} hari</strong> masa garansi. Simpan kode paspor ini untuk
                  klaim garansi atau layanan perawatan di studio KANA.
                </p>
              ) : null}
            </div>
          ) : null}

          {specs.length > 0 ? (
            <section className="passport-block" aria-label="Spesifikasi produk">
              <h2 className="passport-block__title">
                <Sparkles size={15} strokeWidth={1.8} aria-hidden="true" />
                Spesifikasi tercatat
              </h2>
              <dl className="spec-list">
                {specs.map(([label, value], index) => (
                  <div key={`${label}-${index}`}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          {passport.care ? (
            <section className="passport-block" aria-label="Panduan perawatan">
              <h2 className="passport-block__title">
                <ShieldCheck size={15} strokeWidth={1.8} aria-hidden="true" />
                Panduan perawatan
              </h2>
              <p className="passport-block__text">{passport.care}</p>
            </section>
          ) : null}

          <p className="passport-note">
            <LockKeyhole size={15} strokeWidth={1.8} aria-hidden="true" />
            Halaman publik ini hanya menampilkan data produk dan garansi — tanpa identitas, alamat, atau
            nomor pesanan pembeli. Paspor dinonaktifkan otomatis bila pesanan dibatalkan.
          </p>
        </div>
      </div>
    </div>
  )
}

export function PassportPage({ code }) {
  const remote = useRemote(`/api/passports/${encodeURIComponent(code || '')}`)
  const passport = remote.data?.passport || null

  return (
    <div className="feature-page passport-page">
      <div className="container">
        <FeatureCrumb current="Paspor Produk" />
        {remote.loading ? (
          <FeatureLoading label="Memverifikasi paspor produk…" />
        ) : remote.error || !passport ? (
          <FeatureError
            eyebrow="Verifikasi Gagal"
            title={
              <>
                Paspor tidak <em>ditemukan.</em>
              </>
            }
            message={
              remote.error ||
              'Kode paspor tidak dikenali. Periksa kembali kode pada kartu keaslian produk Anda.'
            }
            onRetry={remote.status === 0 ? remote.retry : undefined}
          >
            <a href="#/akun?bagian=paspor" className="btn btn--outline">
              <ArrowLeft size={16} strokeWidth={1.8} aria-hidden="true" />
              Koleksi Saya
            </a>
            <a href="#/shop" className="btn btn--ghost">
              Jelajahi Koleksi
            </a>
          </FeatureError>
        ) : (
          <PassportView passport={passport} />
        )}
      </div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════
   Wishlist Hadiah — halaman publik read-only, tamu tetap bisa lihat
   ══════════════════════════════════════════════════════════════ */

function GiftCard({ product, token, role, onBuy }) {
  const soldOut = Math.max(0, product.stock) <= 0
  const colors = Array.isArray(product.colors) ? product.colors : []
  const images = Array.isArray(product.images) ? product.images : []
  const nextPath = `/hadiah/${token}?beli=${encodeURIComponent(product.id)}`
  const loginHref = `#/masuk?next=${encodeURIComponent(nextPath)}`

  return (
    <article className="gift-card">
      <a
        href={`#/product/${product.slug}`}
        className="gift-card__media"
        aria-label={`Lihat ${product.name}`}
      >
        {images[0] ? <img src={images[0]} alt={product.name} loading="lazy" decoding="async" /> : null}
        {product.badge ? <span className="badge badge--ink gift-card__badge">{product.badge}</span> : null}
      </a>
      <div className="gift-card__body">
        <span className="gift-card__cat">{getCategoryLabel(product.category)}</span>
        <h2 className="gift-card__name">
          <a href={`#/product/${product.slug}`}>{product.name}</a>
        </h2>
        <div className="gift-card__price-row">
          <strong>{formatIDR(product.price)}</strong>
          {product.compareAt > product.price ? <s>{formatIDR(product.compareAt)}</s> : null}
        </div>
        {colors.length > 0 ? (
          <div className="gift-card__swatches" aria-label={`${colors.length} pilihan warna`}>
            {colors.slice(0, 5).map((option) => (
              <span
                key={option.name}
                className="gift-card__swatch"
                style={{ backgroundColor: option.hex }}
                title={option.name}
              />
            ))}
            <span className="gift-card__swatch-label">
              {colors.length > 1 ? `${colors.length} warna` : colors[0].name}
            </span>
          </div>
        ) : null}
        <span className={`gift-card__stock${soldOut ? ' is-out' : ''}`}>
          {soldOut ? 'Stok habis' : 'Tersedia untuk dihadiahkan'}
        </span>
        {soldOut ? (
          <button type="button" className="btn btn--outline btn--sm gift-card__cta" disabled>
            <ShoppingBag size={15} strokeWidth={1.8} aria-hidden="true" />
            Stok Habis
          </button>
        ) : role === 'guest' ? (
          <a href={loginHref} className="btn btn--primary btn--sm gift-card__cta">
            <ShoppingBag size={15} strokeWidth={1.8} aria-hidden="true" />
            Beli untuk Dia
          </a>
        ) : (
          <button
            type="button"
            className="btn btn--primary btn--sm gift-card__cta"
            onClick={() => onBuy(product)}
          >
            <ShoppingBag size={15} strokeWidth={1.8} aria-hidden="true" />
            Beli untuk Dia
          </button>
        )}
      </div>
    </article>
  )
}

export function GiftWishlistPage({ token, route, role = 'guest', canShop = false, onBuy, onAutoAdd }) {
  const remote = useRemote(`/api/gift-wishlists/${encodeURIComponent(token || '')}`)
  const gift = remote.data?.gift || null
  const items = Array.isArray(gift?.items) ? gift.items : []
  const beli = route?.params?.get('beli') || ''
  const handledRef = useRef('')

  // Setelah tamu masuk lewat tautan hadiah, produk yang dipilih otomatis masuk ke tas.
  useEffect(() => {
    if (!beli || !gift || !canShop) return
    if (handledRef.current === beli) return
    handledRef.current = beli
    const product = items.find((item) => item.id === beli)
    window.history.replaceState(null, '', `#/hadiah/${token}`)
    if (product) onAutoAdd?.(product)
  }, [beli, gift, canShop, items, onAutoAdd, token])

  const guest = role === 'guest'
  const admin = role === 'admin'

  return (
    <div className="feature-page gift-page">
      <div className="container">
        <FeatureCrumb current="Wishlist Hadiah" />
        {remote.loading ? (
          <FeatureLoading label="Membuka wishlist hadiah…" />
        ) : remote.error || !gift ? (
          <FeatureError
            eyebrow="Tautan Tidak Aktif"
            title={
              <>
                Wishlist ini sudah <em>tidak tersedia.</em>
              </>
            }
            message={
              remote.error ||
              'Tautan wishlist hadiah mungkin sudah dinonaktifkan atau diperbarui oleh pemiliknya.'
            }
            onRetry={remote.status === 0 ? remote.retry : undefined}
          >
            <a href="#/shop" className="btn btn--outline">
              Jelajahi Koleksi
            </a>
          </FeatureError>
        ) : (
          <div className="gift-view">
            <header className="feature-head gift-head">
              <span className="eyebrow">
                <Gift size={14} strokeWidth={1.9} aria-hidden="true" />
                Wishlist Hadiah
              </span>
              <h1 className="feature-title">
                Hadiah untuk <em>{gift.displayName}</em>
              </h1>
              {gift.note ? <blockquote className="gift-note">“{gift.note}”</blockquote> : null}
              <p className="feature-lead">
                {items.length} produk pilihan
                {gift.updatedAt ? ` · diperbarui ${formatLongDate(gift.updatedAt)}` : ''}. Tekan{' '}
                <strong>Beli untuk Dia</strong> — produk akan masuk ke tas Anda, lalu selesaikan checkout
                seperti biasa. Pemilik wishlist tidak melihat siapa yang membeli.
              </p>
            </header>

            {guest ? (
              <div className="gift-guest-note" role="note">
                <LockKeyhole size={17} strokeWidth={1.8} aria-hidden="true" />
                <p>
                  <strong>Anda melihat sebagai tamu.</strong> Wishlist ini dapat dilihat tanpa masuk. Untuk
                  membelikan hadiah, masuk atau{' '}
                  <a href={`#/daftar?next=${encodeURIComponent(`/hadiah/${token}`)}`}>daftar akun user</a>{' '}
                  terlebih dahulu — produk pilihan akan otomatis masuk ke tas setelah Anda masuk.
                </p>
              </div>
            ) : null}
            {admin ? (
              <div className="gift-guest-note" role="note">
                <ShieldCheck size={17} strokeWidth={1.8} aria-hidden="true" />
                <p>
                  <strong>Mode Admin.</strong> Akun Admin hanya mengelola katalog. Masuk sebagai user untuk
                  membelikan hadiah dari wishlist ini.
                </p>
              </div>
            ) : null}

            {items.length === 0 ? (
              <div className="feature-state">
                <span className="feature-state__icon" aria-hidden="true">
                  <Gift size={28} strokeWidth={1.6} />
                </span>
                <h2 className="feature-state__title">Daftar hadiah masih kosong</h2>
                <p>Pemilik wishlist belum menambahkan produk. Coba buka lagi nanti, atau jelajahi koleksi.</p>
                <div className="feature-state__actions">
                  <a href="#/shop" className="btn btn--primary">
                    Jelajahi Koleksi
                    <ArrowRight size={16} strokeWidth={1.8} aria-hidden="true" />
                  </a>
                </div>
              </div>
            ) : (
              <ul className="gift-grid" aria-label={`Wishlist hadiah ${gift.displayName}`}>
                {items.map((product) => (
                  <li key={product.id}>
                    <GiftCard product={product} token={token} role={role} onBuy={onBuy} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════
   Lacak Pesanan — tautan publik read-only tanpa data sensitif
   ══════════════════════════════════════════════════════════════ */

function TrackView({ tracking }) {
  const meta = getOrderStatusMeta(tracking.status)
  const StatusIcon = TRACK_ICONS[tracking.status] || Clock3
  const timeline = Array.isArray(tracking.timeline) ? tracking.timeline : []
  const cancelled = tracking.status === 'cancelled'

  return (
    <div className="track-view">
      <header className="feature-head">
        <span className="eyebrow">
          <Truck size={14} strokeWidth={1.9} aria-hidden="true" />
          Lacak Pesanan
        </span>
        <h1 className="feature-title">
          Perjalanan pesanan <em>{tracking.orderNumber}</em>
        </h1>
        <p className="feature-lead">
          Halaman publik ini hanya menampilkan status pengiriman. Alamat, kontak, rincian harga, dan metode
          pembayaran tidak pernah ditampilkan.
        </p>
      </header>

      <div className="track-card">
        <div className="track-card__top">
          <div className="track-card__id-wrap">
            <span className="track-card__label">Nomor pesanan</span>
            <strong className="track-card__id">{tracking.orderNumber}</strong>
          </div>
          <span className={`order-status order-status--${meta.tone}`}>
            <StatusIcon size={13} strokeWidth={2} aria-hidden="true" />
            {meta.label}
          </span>
        </div>

        <dl className="track-facts">
          <div>
            <dt>Status saat ini</dt>
            <dd>{meta.label}</dd>
          </div>
          <div>
            <dt>{cancelled ? 'Status akhir' : 'Estimasi tiba'}</dt>
            <dd>{cancelled ? 'Pesanan dibatalkan' : tracking.estimatedDelivery}</dd>
          </div>
          <div>
            <dt>Kurir</dt>
            <dd>
              {tracking.courier?.label || '—'}
              {tracking.courier?.eta ? ` · ${tracking.courier.eta}` : ''}
            </dd>
          </div>
          <div>
            <dt>Terakhir diperbarui</dt>
            <dd>{formatOrderDateTime(tracking.updatedAt)}</dd>
          </div>
        </dl>

        <h2 className="track-card__subtitle">Riwayat Perjalanan Pesanan</h2>
        {timeline.length > 0 ? (
          <ol className="order-timeline track-timeline" aria-label="Riwayat status pesanan">
            {timeline.map((event, index) => {
              const eventMeta = getOrderStatusMeta(event.status)
              return (
                <li
                  key={`${event.status}-${event.createdAt}-${index}`}
                  className={`order-timeline__item order-timeline__item--${eventMeta.tone}`}
                >
                  <span className="order-timeline__dot" aria-hidden="true" />
                  <div className="order-timeline__body">
                    <div className="order-timeline__top">
                      <strong>{event.label || eventMeta.label}</strong>
                      <time dateTime={event.createdAt}>{formatOrderDateTime(event.createdAt)}</time>
                    </div>
                    {event.note ? <p>{event.note}</p> : null}
                  </div>
                </li>
              )
            })}
          </ol>
        ) : (
          <p className="track-empty">Belum ada riwayat status untuk pesanan ini.</p>
        )}

        <p className="track-note">
          <LockKeyhole size={15} strokeWidth={1.8} aria-hidden="true" />
          Tautan ini bersifat rahasia dan dapat dinonaktifkan kapan pun oleh pembeli melalui halaman Akun.
          Pengiriman dan pembayaran di KANA masih simulasi — tidak ada produk fisik yang dikirim.
        </p>
      </div>
    </div>
  )
}

export function TrackOrderPage({ token }) {
  const remote = useRemote(`/api/track/${encodeURIComponent(token || '')}`)
  const tracking = remote.data?.tracking || null

  return (
    <div className="feature-page track-page">
      <div className="container">
        <FeatureCrumb current="Lacak Pesanan" />
        {remote.loading ? (
          <FeatureLoading label="Memuat status pesanan…" />
        ) : remote.error || !tracking ? (
          <FeatureError
            eyebrow="Tautan Tidak Aktif"
            title={
              <>
                Tautan lacak <em>tidak ditemukan.</em>
              </>
            }
            message={
              remote.error ||
              'Tautan mungkin sudah dinonaktifkan atau dibuat ulang oleh pembeli. Minta tautan terbaru bila diperlukan.'
            }
            onRetry={remote.status === 0 ? remote.retry : undefined}
          >
            <a href="#/" className="btn btn--outline">
              Kembali ke Beranda
            </a>
          </FeatureError>
        ) : (
          <TrackView tracking={tracking} />
        )}
      </div>
    </div>
  )
}
