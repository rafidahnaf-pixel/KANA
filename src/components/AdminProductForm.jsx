import { useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  LoaderCircle,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import { BADGES, getImageLabel } from '../data/catalog'
import { CATEGORIES, IMAGE_LIBRARY } from '../data/products'
import { useCatalog } from '../context/CatalogContext'
import { classNames, formatIDR } from '../lib/utils'
import { useEscape, useFocusTrap } from '../hooks'
import { useI18n } from '../context/I18nContext'

const FALLBACK_HEXES = ['#1c1a17', '#b0613c', '#3f6a4f', '#2f4a63', '#c9a227', '#7a4b3a']
const HEX_PATTERN = /^#[0-9a-f]{6}$/i

const ERROR_FOCUS_ORDER = [
  'form',
  'name',
  'category',
  'price',
  'compareAt',
  'badge',
  'tagline',
  'description',
  'care',
  'stock',
  'status',
  'colors',
  'images',
  'specs',
]

const ERROR_FOCUS_IDS = {
  form: 'admin-form-error',
  name: 'admin-name',
  category: 'admin-category',
  price: 'admin-price',
  compareAt: 'admin-compareAt',
  badge: 'admin-badge',
  tagline: 'admin-tagline',
  description: 'admin-description',
  care: 'admin-care',
  stock: 'admin-stock',
  status: 'admin-status',
  colors: 'admin-color-name-0',
  images: 'admin-images',
  specs: 'admin-spec-label-0',
}

function buildInitialForm(product) {
  if (product) {
    return {
      name: product.name,
      category: product.category,
      price: String(product.price),
      compareAt: product.compareAt ? String(product.compareAt) : '',
      badge: product.badge || '',
      stock: String(product.stock),
      status: product.status === 'draft' ? 'draft' : 'active',
      featured: Number(product.featured) > 0,
      tagline: product.tagline || '',
      description: product.description || '',
      care: product.care || '',
      colors: product.colors.map((color) => ({ name: color.name, hex: color.hex })),
      images: product.images.slice(0, 2),
      specs: product.specs.map(([label, value]) => ({ label, value })),
    }
  }
  const category = 'watches'
  return {
    name: '',
    category,
    price: '',
    compareAt: '',
    badge: '',
    stock: '10',
    status: 'active',
    featured: false,
    tagline: '',
    description: '',
    care: '',
    colors: [{ name: 'Original', hex: '#b0613c' }],
    images: [IMAGE_LIBRARY[category][0]],
    specs: [{ label: '', value: '' }],
  }
}

function AdminField({ id, label, error, optional = false, hint, aside, className, children }) {
  const { t } = useI18n()
  return (
    <div className={classNames('field admin-field', error && 'has-error', className)}>
      <div className="admin-field__label">
        <label htmlFor={id}>
          {t(label)}
          {optional ? <span className="field__optional"> ({t('opsional')})</span> : null}
        </label>
        {aside ? <span className="admin-field__aside">{aside}</span> : null}
      </div>
      {children}
      {error ? (
        <p className="field__error" id={`${id}-error`} role="alert">
          {t(error)}
        </p>
      ) : hint ? (
        <p className="field__hint" id={`${id}-hint`}>
          {t(hint)}
        </p>
      ) : null}
    </div>
  )
}

function FormSection({ id, title, description, children }) {
  const { t } = useI18n()
  return (
    <section className="admin-section" aria-labelledby={id}>
      <div className="admin-section__head">
        <h3 id={id}>{t(title)}</h3>
        <p>{t(description)}</p>
      </div>
      {children}
    </section>
  )
}

export default function AdminProductForm({ mode, product, onClose, onSaved }) {
  const { createProduct, updateProduct } = useCatalog()
  const { t, isEn } = useI18n()
  const editingId = product?.id || null
  const isEdit = mode === 'edit' && Boolean(product)
  const trapRef = useFocusTrap(true)

  const [form, setForm] = useState(() => buildInitialForm(product))
  const [errors, setErrors] = useState({})
  const [dirty, setDirty] = useState(false)
  const [discardPrompt, setDiscardPrompt] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const submittedRef = useRef(false)

  const updateForm = (updater, clearKeys = []) => {
    setForm((previous) => (typeof updater === 'function' ? updater(previous) : { ...previous, ...updater }))
    setDirty(true)
    setDiscardPrompt(false)
    if (clearKeys.length > 0) {
      setErrors((previous) => {
        if (!clearKeys.some((key) => previous[key])) return previous
        const next = { ...previous }
        clearKeys.forEach((key) => delete next[key])
        return next
      })
    }
  }

  const setField = (name, value) => updateForm({ [name]: value }, [name])

  const requestClose = () => {
    if (submitting) return
    if (dirty) {
      setDiscardPrompt(true)
      return
    }
    onClose()
  }

  useEscape(requestClose)

  const categoryLibrary = useMemo(
    () => IMAGE_LIBRARY[form.category] || IMAGE_LIBRARY.watches,
    [form.category],
  )

  const priceNumber = Number(String(form.price).trim())
  const pricePreview =
    /^\d+$/.test(String(form.price).trim()) && Number.isFinite(priceNumber) && priceNumber > 0
      ? formatIDR(priceNumber)
      : null

  const a11y = (key, hasHint = false) => ({
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key]
      ? `admin-${key}-error`
      : hasHint
        ? `admin-${key}-hint`
        : undefined,
  })

  /* ── Handlers untuk field berulang ───────────────────────── */
  const handleCategoryChange = (nextCategory) => {
    updateForm((previous) => {
      const library = IMAGE_LIBRARY[nextCategory] || []
      const kept = previous.images.filter((image) => library.includes(image))
      return {
        ...previous,
        category: nextCategory,
        images: kept.length > 0 ? kept : [library[0]],
      }
    }, ['category', 'images'])
  }

  const addColor = () => {
    if (form.colors.length >= 4) return
    updateForm((previous) => {
      const used = new Set(previous.colors.map((color) => color.hex.toLowerCase()))
      const hex = FALLBACK_HEXES.find((value) => !used.has(value)) || FALLBACK_HEXES[0]
      return {
        ...previous,
        colors: [...previous.colors, { name: t('Warna {n}', { n: previous.colors.length + 1 }), hex }],
      }
    }, ['colors'])
  }

  const updateColor = (index, key, value) => {
    updateForm(
      (previous) => ({
        ...previous,
        colors: previous.colors.map((color, colorIndex) =>
          colorIndex === index ? { ...color, [key]: value } : color,
        ),
      }),
      ['colors'],
    )
  }

  const removeColor = (index) => {
    if (form.colors.length <= 1) return
    updateForm(
      (previous) => ({ ...previous, colors: previous.colors.filter((_, colorIndex) => colorIndex !== index) }),
      ['colors'],
    )
  }

  const selectImage = (slot, path) => {
    updateForm((previous) => {
      if (slot === 0) {
        const next = [path]
        if (previous.images[1] && previous.images[1] !== path) next.push(previous.images[1])
        return { ...previous, images: next }
      }
      if (previous.images[1] === path) return { ...previous, images: [previous.images[0]] }
      if (path === previous.images[0]) return previous
      return { ...previous, images: [previous.images[0], path] }
    }, ['images'])
  }

  const addSpec = () => {
    if (form.specs.length >= 8) return
    updateForm((previous) => ({ ...previous, specs: [...previous.specs, { label: '', value: '' }] }), ['specs'])
  }

  const updateSpec = (index, key, value) => {
    updateForm(
      (previous) => ({
        ...previous,
        specs: previous.specs.map((spec, specIndex) =>
          specIndex === index ? { ...spec, [key]: value } : spec,
        ),
      }),
      ['specs'],
    )
  }

  const removeSpec = (index) => {
    if (form.specs.length <= 1) return
    updateForm(
      (previous) => ({ ...previous, specs: previous.specs.filter((_, specIndex) => specIndex !== index) }),
      ['specs'],
    )
  }

  /* ── Submit ──────────────────────────────────────────────── */
  const focusFirstError = (nextErrors) => {
    const firstKey = ERROR_FOCUS_ORDER.find((key) => nextErrors[key])
    if (!firstKey) return
    const target = document.getElementById(ERROR_FOCUS_IDS[firstKey])
    if (!target) return
    window.requestAnimationFrame(() => {
      target.focus({ preventScroll: true })
      target.scrollIntoView({ block: 'center', behavior: 'smooth' })
    })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (submittedRef.current) return
    submittedRef.current = true
    setDiscardPrompt(false)
    setSubmitting(true)

    const payload = {
      name: form.name,
      category: form.category,
      price: form.price,
      compareAt: form.compareAt,
      badge: form.badge,
      tagline: form.tagline,
      description: form.description,
      care: form.care,
      stock: form.stock,
      status: form.status,
      featured: form.featured,
      colors: form.colors,
      images: form.images,
      specs: form.specs,
    }

    const result = isEdit ? await updateProduct(editingId, payload) : await createProduct(payload)
    submittedRef.current = false
    setSubmitting(false)

    if (!result.ok) {
      const nextErrors = result.errors || { form: t('Produk tidak dapat disimpan. Periksa kembali isian Anda.') }
      setErrors(nextErrors)
      focusFirstError(nextErrors)
      return
    }

    onSaved(result.product, isEdit ? 'edit' : 'create')
  }

  const errorKeys = ERROR_FOCUS_ORDER.filter((key) => errors[key] && key !== 'form')
  const errorCount = errorKeys.length + (errors.form ? 1 : 0)
  const colorHex = (value) => (HEX_PATTERN.test(value) ? value : '#b0613c')

  return (
    <div className="modal-root modal-root--admin">
      <div className="overlay-backdrop" onClick={requestClose} aria-hidden="true" />
      <div
        ref={trapRef}
        className="admin-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-modal-title"
        tabIndex={-1}
      >
        <header className="admin-modal__head">
          <div className="admin-modal__head-text">
            <span className="eyebrow eyebrow--plain">{isEdit ? t('Edit Produk') : t('Produk Baru')}</span>
            <h2 id="admin-modal-title" className="admin-modal__title">
              {isEdit ? product.name : t('Tambah Produk')}
            </h2>
          </div>
          <button
            type="button"
            className="overlay-close admin-modal__close"
            onClick={requestClose}
            aria-label={t('Tutup formulir produk')}
          >
            <X size={20} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </header>

        <form className="admin-form" onSubmit={handleSubmit} noValidate>
          <div className="admin-modal__body">
            {errorCount > 0 ? (
              <div className="admin-alert" id="admin-form-error" role="alert" tabIndex={-1}>
                <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />
                <span>
                  {errors.form
                    ? t(errors.form)
                    : t('Periksa kembali {n} bagian yang ditandai di bawah, lalu simpan lagi.', { n: errorCount })}
                </span>
              </div>
            ) : null}

            <FormSection
              id="admin-sec-basic"
              title="Informasi dasar"
              description="Nama, kategori, harga, dan ketersediaan produk di storefront."
            >
              <div className="admin-fields">
                <AdminField id="admin-name" label="Nama produk" error={errors.name} className="field--full">
                  <input
                    id="admin-name"
                    type="text"
                    value={form.name}
                    onChange={(event) => setField('name', event.target.value)}
                    placeholder={t('Contoh: Aria Automatic 36')}
                    autoComplete="off"
                    data-autofocus
                    {...a11y('name')}
                  />
                </AdminField>

                <AdminField id="admin-category" label="Kategori" error={errors.category}>
                  <select
                    id="admin-category"
                    value={form.category}
                    onChange={(event) => handleCategoryChange(event.target.value)}
                    {...a11y('category')}
                  >
                    {CATEGORIES.map((category) => (
                      <option key={category.id} value={category.id}>
                        {isEn && category.labelEn ? category.labelEn : category.label}
                      </option>
                    ))}
                  </select>
                </AdminField>

                <AdminField id="admin-badge" label="Label produk" optional error={errors.badge}>
                  <select
                    id="admin-badge"
                    value={form.badge}
                    onChange={(event) => setField('badge', event.target.value)}
                    {...a11y('badge')}
                  >
                    <option value="">{t('Tanpa label')}</option>
                    {BADGES.map((badge) => (
                      <option key={badge} value={badge}>
                        {badge}
                      </option>
                    ))}
                  </select>
                </AdminField>

                <AdminField
                  id="admin-price"
                  label="Harga jual"
                  error={errors.price}
                  hint={
                    pricePreview
                      ? t('Tampil di toko sebagai {price}.', { price: pricePreview })
                      : t('Hanya angka, tanpa titik atau “Rp”. Minimal Rp50.000.')
                  }
                >
                  <div className="admin-affix">
                    <span aria-hidden="true">Rp</span>
                    <input
                      id="admin-price"
                      type="text"
                      inputMode="numeric"
                      value={form.price}
                      onChange={(event) => setField('price', event.target.value)}
                      placeholder="1500000"
                      autoComplete="off"
                      {...a11y('price', true)}
                    />
                  </div>
                </AdminField>

                <AdminField
                  id="admin-compareAt"
                  label="Harga coret"
                  optional
                  error={errors.compareAt}
                  hint="Harus lebih tinggi dari harga jual; tampil dicoret di toko."
                >
                  <div className="admin-affix">
                    <span aria-hidden="true">Rp</span>
                    <input
                      id="admin-compareAt"
                      type="text"
                      inputMode="numeric"
                      value={form.compareAt}
                      onChange={(event) => setField('compareAt', event.target.value)}
                      placeholder="1800000"
                      autoComplete="off"
                      {...a11y('compareAt', true)}
                    />
                  </div>
                </AdminField>

                <AdminField
                  id="admin-stock"
                  label="Stok"
                  error={errors.stock}
                  hint="Stok 0 membuat produk tampil “Stok habis” dan tidak bisa dibeli."
                >
                  <input
                    id="admin-stock"
                    type="text"
                    inputMode="numeric"
                    value={form.stock}
                    onChange={(event) => setField('stock', event.target.value)}
                    placeholder="10"
                    autoComplete="off"
                    {...a11y('stock', true)}
                  />
                </AdminField>

                <AdminField id="admin-status" label="Status tayang" error={errors.status}>
                  <select
                    id="admin-status"
                    value={form.status}
                    onChange={(event) => setField('status', event.target.value)}
                    {...a11y('status')}
                  >
                    <option value="active">{t('Aktif — tampil di storefront')}</option>
                    <option value="draft">{t('Draft — disembunyikan dari storefront')}</option>
                  </select>
                </AdminField>

                <label className="admin-check field--full">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(event) => updateForm({ featured: event.target.checked }, ['featured'])}
                  />
                  <span className="admin-check__box" aria-hidden="true">
                    <Check size={13} strokeWidth={2.6} />
                  </span>
                  <span className="admin-check__text">
                    <strong>{t('Jadikan produk unggulan')}</strong>
                    <span>{t('Tampil di tab “Semua” pada bagian Paling Dicari di beranda.')}</span>
                  </span>
                </label>
              </div>
            </FormSection>

            <FormSection
              id="admin-sec-copy"
              title={'Deskripsi & perawatan'}
              description="Cerita singkat produk yang tampil di halaman produk dan hasil pencarian."
            >
              <div className="admin-fields">
                <AdminField
                  id="admin-tagline"
                  label="Tagline"
                  error={errors.tagline}
                  className="field--full"
                  aside={<span className={form.tagline.length > 140 ? 'is-over' : ''}>{form.tagline.length}/140</span>}
                >
                  <input
                    id="admin-tagline"
                    type="text"
                    value={form.tagline}
                    onChange={(event) => setField('tagline', event.target.value)}
                    placeholder={t('Satu kalimat pendek yang menggambarkan karakter produk.')}
                    autoComplete="off"
                    {...a11y('tagline')}
                  />
                </AdminField>

                <AdminField
                  id="admin-description"
                  label="Deskripsi"
                  error={errors.description}
                  className="field--full"
                  aside={
                    <span className={form.description.length > 1500 ? 'is-over' : ''}>
                      {form.description.length}/1500
                    </span>
                  }
                >
                  <textarea
                    id="admin-description"
                    rows={4}
                    value={form.description}
                    onChange={(event) => setField('description', event.target.value)}
                    placeholder={t('Jelaskan bahan, detail desain, dan cerita di balik produk ini.')}
                    {...a11y('description')}
                  />
                </AdminField>

                <AdminField
                  id="admin-care"
                  label="Panduan perawatan"
                  error={errors.care}
                  className="field--full"
                  aside={<span className={form.care.length > 800 ? 'is-over' : ''}>{form.care.length}/800</span>}
                >
                  <textarea
                    id="admin-care"
                    rows={3}
                    value={form.care}
                    onChange={(event) => setField('care', event.target.value)}
                    placeholder={t('Contoh: Bersihkan dengan kain mikrofiber kering dan simpan di kotak.')}
                    {...a11y('care')}
                  />
                </AdminField>
              </div>
            </FormSection>

            <FormSection
              id="admin-sec-colors"
              title="Pilihan warna"
              description="1–4 pilihan. Nama dan contoh warna tampil sebagai tombol pilihan di halaman produk."
            >
              <div className="color-editor">
                {form.colors.map((color, index) => (
                  <div className="color-row" key={index}>
                    <label className="color-row__swatch" title={t('Pilih warna')}>
                      <input
                        type="color"
                        value={colorHex(color.hex)}
                        onChange={(event) => updateColor(index, 'hex', event.target.value)}
                        aria-label={t('Pilih kode warna untuk warna {n}', { n: index + 1 })}
                      />
                      <span style={{ backgroundColor: colorHex(color.hex) }} aria-hidden="true" />
                    </label>
                    <input
                      id={`admin-color-name-${index}`}
                      type="text"
                      className="color-row__name"
                      value={color.name}
                      onChange={(event) => updateColor(index, 'name', event.target.value)}
                      placeholder={t('Nama warna {n}', { n: index + 1 })}
                      aria-label={t('Nama warna {n}', { n: index + 1 })}
                      aria-invalid={errors.colors ? true : undefined}
                      aria-describedby={errors.colors ? 'admin-colors-error' : undefined}
                    />
                    <span className="color-row__hex" aria-hidden="true">
                      {color.hex.toUpperCase()}
                    </span>
                    <button
                      type="button"
                      className="admin-icon-btn admin-icon-btn--plain"
                      onClick={() => removeColor(index)}
                      disabled={form.colors.length <= 1}
                      aria-label={t('Hapus warna {n}', { n: index + 1 })}
                    >
                      <Trash2 size={16} strokeWidth={1.7} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
              {errors.colors ? (
                <p className="field__error" id="admin-colors-error" role="alert">
                  {t(errors.colors)}
                </p>
              ) : null}
              <button
                type="button"
                className="btn btn--outline btn--sm admin-add-btn"
                onClick={addColor}
                disabled={form.colors.length >= 4}
              >
                <Plus size={15} strokeWidth={2} aria-hidden="true" />
                {t('Tambah warna')}
              </button>
            </FormSection>

            <FormSection
              id="admin-sec-images"
              title="Gambar produk"
              description="Pilih dari pustaka foto lokal KANA sesuai kategori. Gambar kedua bersifat opsional dan tampil saat kursor diarahkan ke kartu produk."
            >
              <div className="image-group" id="admin-images" tabIndex={-1} aria-label={t('Pemilihan gambar produk')}>
                <div className="image-picker__head">
                  <span className="image-picker__label">
                    {t('Gambar utama')} <em>{t('wajib')}</em>
                  </span>
                  <span className="image-picker__value">{t(getImageLabel(form.images[0]))}</span>
                </div>
                <div className="image-picker" role="group" aria-label={t('Pilih gambar utama')}>
                  {categoryLibrary.map((path) => {
                    const active = form.images[0] === path
                    return (
                      <button
                        key={path}
                        type="button"
                        className={classNames('image-opt', active && 'is-active')}
                        onClick={() => selectImage(0, path)}
                        aria-pressed={active}
                        aria-label={t('Gambar utama: {name}', { name: t(getImageLabel(path)) })}
                      >
                        <img src={path} alt="" aria-hidden="true" loading="lazy" decoding="async" />
                        {active ? (
                          <span className="image-opt__check" aria-hidden="true">
                            <Check size={13} strokeWidth={2.6} />
                          </span>
                        ) : null}
                      </button>
                    )
                  })}
                </div>

                <div className="image-picker__head image-picker__head--second">
                  <span className="image-picker__label">
                    {t('Gambar kedua')} <em>{t('opsional')}</em>
                  </span>
                  <span className="image-picker__value">
                    {form.images[1] ? t(getImageLabel(form.images[1])) : t('Tidak dipakai')}
                  </span>
                </div>
                <div className="image-picker" role="group" aria-label={t('Pilih gambar kedua (opsional)')}>
                  {categoryLibrary.map((path) => {
                    const active = form.images[1] === path
                    const isCover = form.images[0] === path
                    return (
                      <button
                        key={path}
                        type="button"
                        className={classNames('image-opt', active && 'is-active', isCover && 'is-cover')}
                        onClick={() => selectImage(1, path)}
                        disabled={isCover}
                        aria-pressed={active}
                        aria-label={
                          isCover
                            ? t('{name} sudah dipakai sebagai gambar utama', { name: t(getImageLabel(path)) })
                            : active
                              ? t('Lepas gambar kedua: {name}', { name: t(getImageLabel(path)) })
                              : t('Jadikan gambar kedua: {name}', { name: t(getImageLabel(path)) })
                        }
                      >
                        <img src={path} alt="" aria-hidden="true" loading="lazy" decoding="async" />
                        {active ? (
                          <span className="image-opt__check" aria-hidden="true">
                            <Check size={13} strokeWidth={2.6} />
                          </span>
                        ) : null}
                      </button>
                    )
                  })}
                </div>
              </div>
              {errors.images ? (
                <p className="field__error" id="admin-images-error" role="alert">
                  {t(errors.images)}
                </p>
              ) : null}
            </FormSection>

            <FormSection
              id="admin-sec-specs"
              title="Spesifikasi"
              description="1–8 baris. Tampil di bagian “Detail & bahan” pada halaman produk."
            >
              <div className="spec-rows">
                {form.specs.map((spec, index) => (
                  <div className="spec-row" key={index}>
                    <input
                      id={`admin-spec-label-${index}`}
                      type="text"
                      value={spec.label}
                      onChange={(event) => updateSpec(index, 'label', event.target.value)}
                      placeholder={t('Label — mis. Material')}
                      aria-label={t('Label spesifikasi {n}', { n: index + 1 })}
                      aria-invalid={errors.specs ? true : undefined}
                      aria-describedby={errors.specs ? 'admin-specs-error' : undefined}
                    />
                    <input
                      type="text"
                      value={spec.value}
                      onChange={(event) => updateSpec(index, 'value', event.target.value)}
                      placeholder={t('Keterangan — mis. Kulit sapi full-grain')}
                      aria-label={t('Keterangan spesifikasi {n}', { n: index + 1 })}
                      aria-invalid={errors.specs ? true : undefined}
                      aria-describedby={errors.specs ? 'admin-specs-error' : undefined}
                    />
                    <button
                      type="button"
                      className="admin-icon-btn admin-icon-btn--plain"
                      onClick={() => removeSpec(index)}
                      disabled={form.specs.length <= 1}
                      aria-label={t('Hapus baris spesifikasi {n}', { n: index + 1 })}
                    >
                      <Trash2 size={16} strokeWidth={1.7} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
              {errors.specs ? (
                <p className="field__error" id="admin-specs-error" role="alert">
                  {t(errors.specs)}
                </p>
              ) : null}
              <button
                type="button"
                className="btn btn--outline btn--sm admin-add-btn"
                onClick={addSpec}
                disabled={form.specs.length >= 8}
              >
                <Plus size={15} strokeWidth={2} aria-hidden="true" />
                {t('Tambah baris')}
              </button>
            </FormSection>
          </div>

          <footer className="admin-modal__foot">
            {discardPrompt ? (
              <div className="admin-discard" role="alert">
                <span className="admin-discard__text">
                  <AlertCircle size={17} strokeWidth={2} aria-hidden="true" />
                  {t('Perubahan belum disimpan.')}
                </span>
                <div className="admin-discard__actions">
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => setDiscardPrompt(false)}
                  >
                    {t('Lanjut mengedit')}
                  </button>
                  <button type="button" className="btn btn--danger btn--sm" onClick={onClose}>
                    {t('Buang perubahan')}
                  </button>
                </div>
              </div>
            ) : (
              <p className="admin-modal__hint">
                <CheckCircle2 size={16} strokeWidth={1.8} aria-hidden="true" />
                {isEdit
                  ? t('Perubahan tersimpan di server dan langsung tampil di storefront setelah disimpan.')
                  : t('Produk aktif akan tersimpan di server dan langsung tampil di storefront.')}
              </p>
            )}
            <div className="admin-modal__actions">
              <button type="button" className="btn btn--outline" onClick={requestClose} disabled={submitting}>
                {t('Batal')}
              </button>
              <button
                type="submit"
                className="btn btn--primary"
                disabled={submitting}
                aria-busy={submitting || undefined}
              >
                {submitting ? (
                  <>
                    <LoaderCircle size={17} strokeWidth={2} className="spin" aria-hidden="true" />
                    {t('Menyimpan…')}
                  </>
                ) : (
                  <>
                    <Save size={17} strokeWidth={1.8} aria-hidden="true" />
                    {isEdit ? t('Simpan Perubahan') : t('Tambah Produk')}
                  </>
                )}
              </button>
            </div>
          </footer>
        </form>
      </div>
    </div>
  )
}

