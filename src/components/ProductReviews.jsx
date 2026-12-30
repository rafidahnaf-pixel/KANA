import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BadgeCheck,
  Camera,
  CheckCircle2,
  ImagePlus,
  MessageSquarePlus,
  Pencil,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import Stars from './Stars'
import { api } from '../lib/api'
import { classNames } from '../lib/utils'
import { useAuth } from '../context/AuthContext'
import { useI18n } from '../context/I18nContext'

const MAX_PHOTOS = 3
const MAX_PHOTO_BYTES = 420 * 1024

function dataUrlBytes(dataUrl) {
  const base64 = String(dataUrl).split(',')[1] || ''
  return Math.floor((base64.length * 3) / 4)
}

async function decodeImageFile(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file)
    } catch {
      // jatuh ke pemuat gambar klasik di bawah
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const image = await new Promise((resolve, reject) => {
      const element = new Image()
      element.onload = () => resolve(element)
      element.onerror = () => reject(new Error('Gambar tidak dapat dibaca.'))
      element.src = url
    })
    return image
  } finally {
    // Gambar sudah tersalin ke kanvas sebelum URL dicabut pada pemanggil.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}

/** Kompresi foto di peramban: sisi terpanjang 900 px, JPEG bertahap hingga ≤ 420 KB. */
async function compressPhoto(file) {
  if (!file || !/^image\//.test(file.type)) {
    throw new Error('Pilih berkas gambar (JPG, PNG, atau WebP).')
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Ukuran foto asli maksimal 15 MB.')
  }
  const source = await decodeImageFile(file)
  const width = source.width || source.naturalWidth
  const height = source.height || source.naturalHeight
  if (!width || !height) throw new Error('Gambar tidak dapat dibaca.')
  const scale = Math.min(1, 900 / Math.max(width, height))
  const targetW = Math.max(1, Math.round(width * scale))
  const targetH = Math.max(1, Math.round(height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = targetW
  canvas.height = targetH
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Peramban tidak mendukung kompresi foto.')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, targetW, targetH)
  context.drawImage(source, 0, 0, targetW, targetH)

  const attempts = [
    [900, 0.76],
    [780, 0.66],
    [660, 0.58],
    [560, 0.5],
  ]
  let dataUrl = ''
  for (const [maxSide, quality] of attempts) {
    const ratio = Math.min(1, maxSide / Math.max(width, height))
    const w = Math.max(1, Math.round(width * ratio))
    const h = Math.max(1, Math.round(height * ratio))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, w, h)
      context.drawImage(source, 0, 0, w, h)
    }
    dataUrl = canvas.toDataURL('image/jpeg', quality)
    if (dataUrlBytes(dataUrl) <= MAX_PHOTO_BYTES) break
  }
  if (typeof source.close === 'function') source.close()
  if (dataUrlBytes(dataUrl) > MAX_PHOTO_BYTES) {
    throw new Error('Foto masih terlalu besar setelah dikompres. Coba foto lain.')
  }
  return dataUrl
}

function formatReviewDate(value, locale = 'id-ID') {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(date)
}

function initials(name) {
  return (
    String(name || 'P')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || 'P'
  )
}

const EMPTY_FORM = { rating: 5, title: '', body: '', color: '', size: '', photos: [] }

export default function ProductReviews({ product, onCatalogRefresh }) {
  const { user } = useAuth()
  const { t, isEn } = useI18n()
  const role = user?.role ?? 'guest'
  const [state, setState] = useState({ loading: true, error: '', data: null })
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [photoBusy, setPhotoBusy] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState('')
  const [lightbox, setLightbox] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const fileInputRef = useRef(null)
  const requestRef = useRef(0)

  const load = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = requestRef.current + 1
      requestRef.current = requestId
      if (!silent) setState((previous) => ({ ...previous, loading: true, error: '' }))
      try {
        const data = await api.get(`/api/products/${encodeURIComponent(product.id)}/reviews`)
        if (requestRef.current !== requestId) return
        setState({ loading: false, error: '', data })
      } catch (error) {
        if (requestRef.current !== requestId) return
        setState((previous) => ({ ...previous, loading: false, error: error.message || 'Ulasan belum dapat dimuat.' }))
      }
    },
    [product.id],
  )

  useEffect(() => {
    setFormOpen(false)
    setNotice('')
    setFormError('')
    setFieldErrors({})
    setForm(EMPTY_FORM)
    setLightbox(null)
    load()
  }, [product.id, role, load])

  useEffect(() => {
    if (!lightbox) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') setLightbox(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [lightbox])

  const data = state.data
  const reviews = Array.isArray(data?.reviews) ? data.reviews : []
  const summary = data?.summary || { average: product.rating || 0, count: product.reviews || 0, written: 0, distribution: {} }
  const myReview = useMemo(() => reviews.find((review) => review.mine) || null, [reviews])
  const canReview = Boolean(data?.canReview)
  const hasPurchased = Boolean(data?.hasPurchased)
  const written = Number(summary.written) || 0
  const average = Number(summary.average) || 0
  const totalCount = Number(summary.count) || 0

  const openForm = () => {
    setNotice('')
    setFormError('')
    setFieldErrors({})
    setForm(
      myReview
        ? {
            rating: myReview.rating,
            title: myReview.title || '',
            body: myReview.body || '',
            color: myReview.color || '',
            size: myReview.size || '',
            photos: Array.isArray(myReview.photos) ? myReview.photos : [],
          }
        : { ...EMPTY_FORM, color: product.colors?.[0]?.name || '' },
    )
    setFormOpen(true)
  }

  const handlePhotoPick = async (event) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (files.length === 0) return
    setFormError('')
    setPhotoBusy(true)
    try {
      const next = [...form.photos]
      for (const file of files) {
        if (next.length >= MAX_PHOTOS) {
          setFormError(t('Maksimal {n} foto per ulasan.', { n: MAX_PHOTOS }))
          break
        }
        const compressed = await compressPhoto(file)
        next.push(compressed)
      }
      setForm((previous) => ({ ...previous, photos: next }))
    } catch (error) {
      setFormError(error.message || 'Foto tidak dapat diproses.')
    } finally {
      setPhotoBusy(false)
    }
  }

  const removePhoto = (index) => {
    setForm((previous) => ({ ...previous, photos: previous.photos.filter((_, i) => i !== index) }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (submitting) return
    setFormError('')
    setFieldErrors({})
    const errors = {}
    if (!Number.isInteger(Number(form.rating)) || form.rating < 1 || form.rating > 5) {
      errors.rating = t('Pilih rating 1 hingga 5 bintang.')
    }
    if (form.body.trim().length < 10) {
      errors.body = t('Tulis ulasan minimal 10 karakter agar bermanfaat bagi pembeli lain.')
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }
    setSubmitting(true)
    try {
      const payload = await api.post('/api/reviews', {
        productId: product.id,
        rating: Number(form.rating),
        title: form.title.trim(),
        body: form.body.trim(),
        color: form.color,
        size: form.size,
        photos: form.photos,
      })
      const { product: _updatedProduct, ...reviewData } = payload || {}
      setState({ loading: false, error: '', data: reviewData })
      setFormOpen(false)
      setNotice(
        payload?.created
          ? t('Terima kasih! Ulasan Anda sudah tayang.')
          : t('Ulasan Anda berhasil diperbarui.'),
      )
      onCatalogRefresh?.()
    } catch (error) {
      const errorsFromServer = error?.data?.errors
      if (errorsFromServer && typeof errorsFromServer === 'object') {
        const localized = {}
        Object.entries(errorsFromServer).forEach(([key, message]) => {
          localized[key] = t(String(message))
        })
        setFieldErrors(localized)
      }
      setFormError(error.message || 'Ulasan belum dapat dikirim. Coba lagi.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (deleting) return
    setDeleting(true)
    setFormError('')
    try {
      const payload = await api.delete(`/api/reviews/${encodeURIComponent(product.id)}`)
      const { product: _updatedProduct, deleted: _deleted, ...reviewData } = payload || {}
      setState({ loading: false, error: '', data: reviewData })
      setFormOpen(false)
      setNotice(t('Ulasan Anda telah dihapus.'))
      onCatalogRefresh?.()
    } catch (error) {
      setFormError(error.message || 'Ulasan belum dapat dihapus.')
    } finally {
      setDeleting(false)
    }
  }

  const distribution = [5, 4, 3, 2, 1].map((star) => {
    const count = Number(summary.distribution?.[star]) || 0
    const percent = written > 0 ? Math.round((count / written) * 100) : 0
    return { star, count, percent }
  })

  return (
    <section className="reviews section" id="ulasan" aria-labelledby="reviews-title">
      <div className="container">
        <div className="section-head reviews__head">
          <div className="section-head__main">
            <span className="eyebrow">{t('Ulasan Pembeli')}</span>
            <h2 id="reviews-title" className="section-title">
              {t('Kata mereka yang')} <em>{t('sudah memiliki.')}</em>
            </h2>
          </div>
          <div className="section-head__aside">
            <span className="reviews__head-note">
              {typeof summary.withPhotos === 'number'
                ? t('{n} ulasan dengan foto asli pembeli', { n: summary.withPhotos })
                : t('Ulasan asli pembeli KANA')}
            </span>
          </div>
        </div>

        {state.loading && !data ? (
          <div className="reviews__loading" role="status" aria-live="polite">
            {t('Memuat ulasan pembeli…')}
          </div>
        ) : state.error && !data ? (
          <div className="reviews__error" role="alert">
            <p>{t(state.error)}</p>
            <button type="button" className="btn btn--outline btn--sm" onClick={() => load()}>
              {t('Coba lagi')}
            </button>
          </div>
        ) : (
          <div className="reviews__layout">
            <aside className="reviews__summary" aria-label={t('Ringkasan rating')}>
              <div className="reviews__score">
                <strong>{average.toFixed(1)}</strong>
                <div>
                  <Stars value={average} size={16} />
                  <span>
                    {totalCount > 0 ? t('{n} rating pembeli', { n: totalCount }) : t('Belum ada rating')}
                    {written > 0 ? ` · ${t('{n} ulasan tertulis', { n: written })}` : ''}
                  </span>
                </div>
              </div>

              <div className="reviews__bars">
                {distribution.map((row) => (
                  <div key={row.star} className="reviews__bar-row">
                    <span className="reviews__bar-label">
                      {row.star} <Star size={12} strokeWidth={1.6} fill="currentColor" aria-hidden="true" />
                    </span>
                    <span className="reviews__bar-track" aria-hidden="true">
                      <span className="reviews__bar-fill" style={{ width: `${row.percent}%` }} />
                    </span>
                    <span className="reviews__bar-count">{row.count}</span>
                  </div>
                ))}
              </div>
              <p className="reviews__bars-note">{t('Distribusi dihitung dari ulasan tertulis yang tayang.')}</p>

              <dl className="reviews__stats">
                <div>
                  <dt>{t('Pembelian terverifikasi')}</dt>
                  <dd>{t('{n} ulasan', { n: Number(summary.verifiedCount) || 0 })}</dd>
                </div>
                <div>
                  <dt>{t('Dengan foto pembeli')}</dt>
                  <dd>{t('{n} ulasan', { n: Number(summary.withPhotos) || 0 })}</dd>
                </div>
              </dl>

              <div className="reviews__cta">
                {canReview ? (
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => (formOpen ? setFormOpen(false) : openForm())}
                    aria-expanded={formOpen}
                    aria-controls="review-form-panel"
                  >
                    {myReview ? (
                      <>
                        <Pencil size={16} strokeWidth={1.8} aria-hidden="true" />
                        {formOpen ? t('Tutup formulir') : t('Ubah ulasan saya')}
                      </>
                    ) : (
                      <>
                        <MessageSquarePlus size={16} strokeWidth={1.8} aria-hidden="true" />
                        {formOpen ? t('Tutup formulir') : t('Tulis ulasan')}
                      </>
                    )}
                  </button>
                ) : role === 'guest' ? (
                  <a
                    href={`#/masuk?next=${encodeURIComponent(`/product/${product.slug}`)}`}
                    className="btn btn--outline"
                  >
                    {t('Masuk untuk menulis ulasan')}
                  </a>
                ) : (
                  <p className="reviews__role-note">{t('Ulasan ditulis oleh akun user yang berbelanja.')}</p>
                )}
                {canReview ? (
                  <p className="reviews__role-note">
                    {hasPurchased
                      ? t('Anda sudah membeli produk ini — ulasan mendapat lencana Pembelian terverifikasi.')
                      : t('Lencana Pembelian terverifikasi diberikan setelah Anda memesan produk ini.')}
                  </p>
                ) : null}
              </div>
            </aside>

            <div className="reviews__main">
              {notice ? (
                <p className="reviews__notice" role="status" aria-live="polite">
                  <CheckCircle2 size={16} strokeWidth={1.9} aria-hidden="true" /> {notice}
                </p>
              ) : null}

              {formOpen && canReview ? (
                <form
                  id="review-form-panel"
                  className="review-form"
                  onSubmit={handleSubmit}
                  noValidate
                >
                  <div className="review-form__head">
                    <h3>{myReview ? t('Ubah ulasan Anda') : t('Bagikan pengalaman Anda')}</h3>
                    <button
                      type="button"
                      className="review-form__close"
                      onClick={() => setFormOpen(false)}
                      aria-label={t('Tutup formulir ulasan')}
                    >
                      <X size={18} strokeWidth={1.8} aria-hidden="true" />
                    </button>
                  </div>

                  {formError ? (
                    <p className="review-form__alert" role="alert">
                      {t(formError)}
                    </p>
                  ) : null}

                  <fieldset className="review-form__field">
                    <legend>{t('Rating')}</legend>
                    <div className="review-form__stars" role="radiogroup" aria-label={t('Pilih rating bintang')}>
                      {[1, 2, 3, 4, 5].map((star) => {
                        const active = star <= Number(form.rating)
                        return (
                          <button
                            key={star}
                            type="button"
                            role="radio"
                            aria-checked={Number(form.rating) === star}
                            aria-label={t('{n} bintang', { n: star })}
                            className={classNames('review-form__star', active && 'is-active')}
                            onClick={() => setForm((previous) => ({ ...previous, rating: star }))}
                          >
                            <Star size={24} strokeWidth={1.6} fill={active ? 'currentColor' : 'none'} aria-hidden="true" />
                          </button>
                        )
                      })}
                      <span className="review-form__star-label">
                        {t(['', 'Kecewa', 'Kurang', 'Cukup', 'Bagus', 'Luar biasa'][Number(form.rating) || 0])}
                      </span>
                    </div>
                    {fieldErrors.rating ? <span className="field-error">{fieldErrors.rating}</span> : null}
                  </fieldset>

                  <div className="review-form__row">
                    <label className="field review-form__title-field">
                      <span className="field__label">{t('Judul singkat (opsional)')}</span>
                      <input
                        className="input"
                        type="text"
                        value={form.title}
                        maxLength={80}
                        onChange={(event) => setForm((previous) => ({ ...previous, title: event.target.value }))}
                        placeholder={t('Contoh: Ringan dan rapi di pergelangan')}
                      />
                    </label>
                    <label className="field">
                      <span className="field__label">{t('Warna')}</span>
                      <select
                        className="select"
                        value={form.color}
                        onChange={(event) => setForm((previous) => ({ ...previous, color: event.target.value }))}
                      >
                        <option value="">{t('Tidak menyebutkan')}</option>
                        {(product.colors || []).map((color) => (
                          <option key={color.name} value={color.name}>
                            {color.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="field">
                    <span className="field__label">{t('Ulasan Anda')}</span>
                    <textarea
                      className="textarea"
                      rows={4}
                      value={form.body}
                      maxLength={1200}
                      onChange={(event) => setForm((previous) => ({ ...previous, body: event.target.value }))}
                      placeholder={t('Ceritakan kualitas bahan, kenyamanan pemakaian, kecocokan ukuran, atau pengalaman pengiriman…')}
                      aria-invalid={Boolean(fieldErrors.body)}
                      aria-describedby={fieldErrors.body ? 'review-body-error' : undefined}
                    />
                    <span className="review-form__counter">{form.body.length}/1200</span>
                    {fieldErrors.body ? (
                      <span className="field-error" id="review-body-error">
                        {fieldErrors.body}
                      </span>
                    ) : null}
                  </label>

                  <div className="review-form__photos">
                    <div className="review-form__photos-head">
                      <span className="field__label">
                        <Camera size={14} strokeWidth={1.8} aria-hidden="true" /> {t('Foto asli Anda (opsional · maks. {n})', { n: MAX_PHOTOS })}
                      </span>
                      <span className="review-form__photos-hint">
                        {t('Dikompres otomatis di perangkat — foto tidak dikirim ke mana pun selain ulasan ini.')}
                      </span>
                    </div>
                    <div className="review-form__photo-grid">
                      {form.photos.map((photo, index) => (
                        <figure key={`${index}-${photo.slice(-16)}`} className="review-form__photo">
                          <img src={photo} alt={t('Foto ulasan {n}', { n: index + 1 })} />
                          <button
                            type="button"
                            onClick={() => removePhoto(index)}
                            aria-label={t('Hapus foto {n}', { n: index + 1 })}
                          >
                            <X size={14} strokeWidth={2} aria-hidden="true" />
                          </button>
                        </figure>
                      ))}
                      {form.photos.length < MAX_PHOTOS ? (
                        <button
                          type="button"
                          className="review-form__photo-add"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={photoBusy}
                        >
                          <ImagePlus size={20} strokeWidth={1.7} aria-hidden="true" />
                          <span>{photoBusy ? t('Memproses…') : t('Tambah foto')}</span>
                        </button>
                      ) : null}
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      hidden
                      onChange={handlePhotoPick}
                    />
                    {fieldErrors.photos ? <span className="field-error">{fieldErrors.photos}</span> : null}
                  </div>

                  <div className="review-form__actions">
                    <button type="submit" className="btn btn--primary" disabled={submitting || photoBusy}>
                      {submitting ? t('Mengirim ulasan…') : myReview ? t('Simpan perubahan') : t('Kirim ulasan')}
                    </button>
                    {myReview ? (
                      <button
                        type="button"
                        className="btn btn--ghost review-form__delete"
                        onClick={handleDelete}
                        disabled={deleting || submitting}
                      >
                        <Trash2 size={15} strokeWidth={1.8} aria-hidden="true" />
                        {deleting ? t('Menghapus…') : t('Hapus ulasan')}
                      </button>
                    ) : null}
                  </div>
                </form>
              ) : null}

              {reviews.length === 0 ? (
                <div className="reviews__empty">
                  <span className="reviews__empty-icon" aria-hidden="true">
                    <Star size={26} strokeWidth={1.4} />
                  </span>
                  <h3>{t('Belum ada ulasan tertulis.')}</h3>
                  <p>
                    {t('Rating kolektif produk ini')}{' '}
                    {totalCount > 0
                      ? t('{rating} dari {n} pembeli', { rating: average.toFixed(1), n: totalCount })
                      : t('belum tersedia')}
                    . {t('Jadilah yang pertama berbagi pengalaman setelah memiliki produk ini.')}
                  </p>
                </div>
              ) : (
                <ul className="reviews__list">
                  {reviews.map((review) => (
                    <li key={review.id} className="review-card">
                      <header className="review-card__head">
                        <span className="review-card__avatar" aria-hidden="true">
                          {initials(review.authorName)}
                        </span>
                        <div className="review-card__who">
                          <strong>{review.authorName}</strong>
                          <span>
                            {formatReviewDate(review.createdAt, isEn ? 'en-US' : 'id-ID')}
                            {review.color ? ` · ${t('Warna')} ${review.color}` : ''}
                            {review.size ? ` · ${t('Ukuran')} ${review.size}` : ''}
                          </span>
                        </div>
                        <div className="review-card__rating">
                          <Stars value={review.rating} size={14} />
                          {review.verified ? (
                            <span className="review-card__verified" title={t('Pembeli produk ini')}>
                              <BadgeCheck size={14} strokeWidth={2} aria-hidden="true" /> {t('Pembelian terverifikasi')}
                            </span>
                          ) : null}
                          {review.mine ? <span className="review-card__mine">{t('Ulasan Anda')}</span> : null}
                        </div>
                      </header>
                      {review.title ? <h3 className="review-card__title">{review.title}</h3> : null}
                      <p className="review-card__body">{review.body}</p>
                      {Array.isArray(review.photos) && review.photos.length > 0 ? (
                        <div className="review-card__photos">
                          {review.photos.map((photo, index) => (
                            <button
                              key={`${review.id}-${index}`}
                              type="button"
                              className="review-card__photo"
                              onClick={() => setLightbox({ photos: review.photos, index, author: review.authorName })}
                              aria-label={t('Perbesar foto {n} dari {name}', { n: index + 1, name: review.authorName })}
                            >
                              <img src={photo} alt={t('Foto ulasan {name} {n}', { name: review.authorName, n: index + 1 })} loading="lazy" />
                            </button>
                          ))}
                        </div>
                      ) : null}
                      <footer className="review-card__foot">
                        <span>{t('Pembeli KANA')}</span>
                        {review.updatedAt && review.updatedAt !== review.createdAt ? <span>{t('Diperbarui')}</span> : null}
                      </footer>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      {lightbox ? (
        <div
          className="review-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={t('Foto ulasan {name}', { name: lightbox.author })}
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            className="overlay-close review-lightbox__close"
            onClick={() => setLightbox(null)}
            aria-label={t('Tutup foto')}
            autoFocus
          >
            <X size={22} strokeWidth={1.8} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="review-lightbox__nav review-lightbox__nav--prev"
            onClick={(event) => {
              event.stopPropagation()
              setLightbox((previous) => ({
                ...previous,
                index: (previous.index - 1 + previous.photos.length) % previous.photos.length,
              }))
            }}
            aria-label={t('Foto sebelumnya')}
          >
            ‹
          </button>
          <figure onClick={(event) => event.stopPropagation()}>
            <img src={lightbox.photos[lightbox.index]} alt={t('Foto ulasan {name} {n}', { name: lightbox.author, n: lightbox.index + 1 })} />
            <figcaption>
              {lightbox.author} · {lightbox.index + 1}/{lightbox.photos.length}
            </figcaption>
          </figure>
          <button
            type="button"
            className="review-lightbox__nav review-lightbox__nav--next"
            onClick={(event) => {
              event.stopPropagation()
              setLightbox((previous) => ({
                ...previous,
                index: (previous.index + 1) % previous.photos.length,
              }))
            }}
            aria-label={t('Foto berikutnya')}
          >
            ›
          </button>
        </div>
      ) : null}
    </section>
  )
}
