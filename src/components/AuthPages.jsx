import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Info,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  UserRound,
  UserPlus,
} from 'lucide-react'
import Logo from './Logo'
import { navigate } from '../hooks'
import { DEMO_ACCOUNTS, postAuthDestination, useAuth } from '../context/AuthContext'
import { useI18n } from '../context/I18nContext'
import { classNames } from '../lib/utils'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function AuthArt({ variant }) {
  const { t } = useI18n()
  const image = variant === 'register' ? '/images/flatlay.jpg' : '/images/street-style.jpg'
  return (
    <aside className="auth__art" aria-hidden="true">
      <img src={image} alt="" decoding="async" />
      <span className="auth__art-shade" />
      <div className="auth__art-top">
        <Logo light />
      </div>
      <div className="auth__art-copy">
        <span className="auth__art-kicker">
          <Sparkles size={14} strokeWidth={1.8} />
          KANA — Atelier Aksesori
        </span>
        <p className="auth__art-title">
          {t('Aksesori untuk')} <em>{t('kehidupan yang diperhatikan.')}</em>
        </p>
        <ul className="auth__art-list">
          <li>
            <UserRound size={16} strokeWidth={1.8} />
            <span>
              <strong>User</strong> — {t('belanja, wishlist, dan checkout')}
            </span>
          </li>
          <li>
            <ShieldCheck size={16} strokeWidth={1.8} />
            <span>
              <strong>Admin</strong> — {t('mengelola katalog dan memproses pesanan')}
            </span>
          </li>
          <li>
            <Eye size={16} strokeWidth={1.8} />
            <span>
              <strong>{t('Tamu')}</strong> — {t('menjelajah dan melihat koleksi saja')}
            </span>
          </li>
        </ul>
      </div>
    </aside>
  )
}

function TextField({
  id,
  label,
  icon: Icon,
  error,
  invalid = false,
  describedBy,
  optional = false,
  children,
  ...inputProps
}) {
  const { t } = useI18n()
  const hasError = Boolean(error) || invalid
  return (
    <div className={classNames('field auth-field', hasError && 'has-error')}>
      <label htmlFor={id}>
        {label}
        {optional ? <span className="field__optional"> ({t('opsional')})</span> : null}
      </label>
      <div className="auth-input">
        {Icon ? <Icon size={17} strokeWidth={1.7} aria-hidden="true" /> : null}
        <input
          id={id}
          name={id}
          aria-invalid={hasError ? true : undefined}
          aria-describedby={error ? `${id}-error` : describedBy || undefined}
          {...inputProps}
        />
        {children}
      </div>
      {error ? (
        <p className="field__error" id={`${id}-error`} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function PasswordField({ id, label, error, invalid = false, describedBy, ...inputProps }) {
  const { t } = useI18n()
  const [visible, setVisible] = useState(false)
  const hasError = Boolean(error) || invalid
  return (
    <TextField
      id={id}
      label={label}
      icon={LockKeyhole}
      error={error}
      invalid={invalid}
      describedBy={describedBy}
      type={visible ? 'text' : 'password'}
      {...inputProps}
    >
      <button
        type="button"
        className="auth-reveal"
        onClick={() => setVisible((value) => !value)}
        aria-label={visible ? t('Sembunyikan kata sandi') : t('Tampilkan kata sandi')}
        aria-pressed={visible}
      >
        {visible ? (
          <EyeOff size={17} strokeWidth={1.7} aria-hidden="true" />
        ) : (
          <Eye size={17} strokeWidth={1.7} aria-hidden="true" />
        )}
      </button>
    </TextField>
  )
}

function DemoIcon({ role }) {
  return role === 'admin' ? (
    <ShieldCheck size={18} strokeWidth={1.7} aria-hidden="true" />
  ) : (
    <UserRound size={18} strokeWidth={1.7} aria-hidden="true" />
  )
}

export function LoginPage({ route }) {
  const { user, login } = useAuth()
  const { t } = useI18n()
  const nextParam = route.params.get('next') || ''
  const formRef = useRef(null)
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [filledRole, setFilledRole] = useState('')

  useEffect(() => {
    if (!user) return
    navigate(postAuthDestination(user.role, nextParam))
  }, [user, nextParam])

  if (user) return null

  const credentialError = Boolean(formError)

  const updateField = (name, value) => {
    setForm((previous) => ({ ...previous, [name]: value }))
    if (errors[name]) {
      setErrors((previous) => {
        const next = { ...previous }
        delete next[name]
        return next
      })
    }
    if (formError) setFormError('')
    if (filledRole) setFilledRole('')
  }

  const focusField = (id) => {
    window.requestAnimationFrame(() => {
      const el = document.getElementById(id)
      if (el) el.focus()
    })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (submitting) return
    const email = form.email.trim().toLowerCase()
    const nextErrors = {}
    if (!email) nextErrors.email = t('Email wajib diisi.')
    else if (!EMAIL_PATTERN.test(email)) {
      nextErrors.email = t('Masukkan alamat email yang valid, contoh: nama@email.com.')
    }
    if (!form.password) nextErrors.password = t('Kata sandi wajib diisi.')

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      setFormError('')
      focusField(nextErrors.email ? 'login-email' : 'login-password')
      return
    }

    setErrors({})
    setSubmitting(true)
    const result = await login({ email, password: form.password })
    if (!result.ok) {
      setSubmitting(false)
      setFormError(result.error || t('Tidak dapat masuk. Silakan coba lagi.'))
      setFilledRole('')
      focusField('login-password')
    }
  }

  const fillDemo = (account) => {
    setForm({ email: account.email, password: account.password })
    setErrors({})
    setFormError('')
    setFilledRole(account.role)
    focusField('login-password')
  }

  const registerHref = `#/daftar${nextParam ? `?next=${encodeURIComponent(nextParam)}` : ''}`

  return (
    <div className="auth">
      <div className="container">
        <div className="auth__shell">
          <AuthArt variant="login" />

          <div className="auth__panel">
            <div className="auth__panel-inner">
              <span className="eyebrow">{t('Masuk ke Akun')}</span>
              <h1 className="auth__title">
                {t('Selamat datang')} <em>{t('kembali.')}</em>
              </h1>
              <p className="auth__lead">
                {t('Masuk sebagai')} <strong>User</strong> {t('untuk berbelanja dan memantau pesanan, atau sebagai')}{' '}
                <strong>Admin</strong> {t('untuk mengelola katalog sekaligus memproses pesanan.')}
              </p>

              <form className="auth__form" onSubmit={handleSubmit} noValidate ref={formRef}>
                <TextField
                  id="login-email"
                  label="Email"
                  icon={Mail}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="nama@email.com"
                  value={form.email}
                  onChange={(event) => updateField('email', event.target.value)}
                  error={errors.email ? t(errors.email) : ''}
                  invalid={credentialError}
                  describedBy={credentialError ? 'login-error' : undefined}
                />

                <PasswordField
                  id="login-password"
                  label={t('Kata sandi')}
                  autoComplete="current-password"
                  placeholder={t('Masukkan kata sandi')}
                  value={form.password}
                  onChange={(event) => updateField('password', event.target.value)}
                  error={errors.password ? t(errors.password) : ''}
                  invalid={credentialError}
                  describedBy={credentialError ? 'login-error' : undefined}
                />

                {formError ? (
                  <div className="auth-alert" id="login-error" role="alert">
                    <AlertCircle size={18} strokeWidth={1.9} aria-hidden="true" />
                    <span>{t(formError)}</span>
                  </div>
                ) : null}

                <button type="submit" className="btn btn--primary btn--lg auth__submit" disabled={submitting}>
                  <span>{submitting ? t('Memeriksa…') : t('Masuk')}</span>
                  <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
                </button>
              </form>

              <section className="auth-demo" aria-labelledby="auth-demo-title">
                <div className="auth-demo__head">
                  <h2 id="auth-demo-title" className="auth-demo__title">
                    {t('Coba akun demo')}
                  </h2>
                  <span className="auth-demo__hint">{t('Klik untuk mengisi formulir')}</span>
                </div>
                <div className="auth-demo__grid">
                  {DEMO_ACCOUNTS.map((account) => (
                    <button
                      key={account.role}
                      type="button"
                      className={classNames(
                        'demo-account',
                        `demo-account--${account.role}`,
                        filledRole === account.role && 'is-filled',
                      )}
                      onClick={() => fillDemo(account)}
                      aria-label={t('Isi formulir dengan akun demo {role}: {email}', { role: account.label, email: account.email })}
                    >
                      <span className="demo-account__top">
                        <span className="demo-account__icon" aria-hidden="true">
                          <DemoIcon role={account.role} />
                        </span>
                        <span className="demo-account__role">{account.label}</span>
                        {filledRole === account.role ? (
                          <span className="demo-account__check" aria-hidden="true">
                            <Check size={13} strokeWidth={2.4} />
                          </span>
                        ) : null}
                      </span>
                      <span className="demo-account__desc">{t(account.description)}</span>
                      <span className="demo-account__cred">
                        <span>{account.email}</span>
                        <span>{account.password}</span>
                      </span>
                    </button>
                  ))}
                </div>
                <p className="auth-demo__status" aria-live="polite">
                  {filledRole
                    ? t('Akun demo {role} sudah diisi — tekan “Masuk” untuk melanjutkan.', {
                        role: DEMO_ACCOUNTS.find((item) => item.role === filledRole)?.label,
                      })
                    : t('Ingin mencoba sebagai admin? Pilih kartu Admin di atas.')}
                </p>
              </section>

              <p className="auth__switch">
                {t('Belum punya akun?')} <a href={registerHref}>{t('Daftar sekarang')}</a>
              </p>

              <div className="auth__note">
                <Info size={15} strokeWidth={1.8} aria-hidden="true" />
                <p>
                  {t('Akun demo terdaftar di database backend KANA. Kata sandi disimpan sebagai hash scrypt, dan sesi masuk memakai cookie HttpOnly. Ini tetap purwarupa — jangan gunakan kata sandi asli atau data pribadi sungguhan.')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const PASSWORD_RULES = [
  { id: 'length', label: 'Minimal 8 karakter', test: (value) => value.length >= 8 },
  { id: 'mix', label: 'Mengandung huruf dan angka', test: (value) => /[A-Za-z]/.test(value) && /\d/.test(value) },
]

export function RegisterPage({ route }) {
  const { user, register } = useAuth()
  const { t } = useI18n()
  const nextParam = route.params.get('next') || ''
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirmPassword: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!user) return
    navigate(postAuthDestination(user.role, nextParam))
  }, [user, nextParam])

  if (user) return null

  const updateField = (name, value) => {
    setForm((previous) => ({ ...previous, [name]: value }))
    if (errors[name]) {
      setErrors((previous) => {
        const next = { ...previous }
        delete next[name]
        return next
      })
    }
    if (formError) setFormError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setFormError('')
    const result = await register({ ...form })
    if (!result.ok) {
      const nextErrors = result.errors || { form: t('Pendaftaran tidak dapat diproses. Silakan coba lagi.') }
      setSubmitting(false)
      setErrors(nextErrors)
      if (nextErrors.form) setFormError(nextErrors.form)
      const order = ['name', 'email', 'phone', 'password', 'confirmPassword']
      const ids = {
        name: 'reg-name',
        email: 'reg-email',
        phone: 'reg-phone',
        password: 'reg-password',
        confirmPassword: 'reg-confirm',
      }
      const first = order.find((key) => nextErrors[key])
      if (first) {
        window.requestAnimationFrame(() => {
          const el = document.getElementById(ids[first])
          if (el) {
            el.focus()
            el.scrollIntoView({ block: 'center', behavior: 'smooth' })
          }
        })
      } else {
        window.requestAnimationFrame(() => document.getElementById('reg-form-error')?.focus())
      }
      return
    }
    setErrors({})
  }

  const loginHref = `#/masuk${nextParam ? `?next=${encodeURIComponent(nextParam)}` : ''}`
  const passwordValue = form.password

  return (
    <div className="auth">
      <div className="container">
        <div className="auth__shell">
          <AuthArt variant="register" />

          <div className="auth__panel">
            <div className="auth__panel-inner">
              <span className="eyebrow">{t('Buat Akun')}</span>
              <h1 className="auth__title">
                {t('Mulai koleksi')} <em>{t('Anda.')}</em>
              </h1>
              <p className="auth__lead">
                {t('Daftar sebagai')} <strong>User</strong>{' '}
                {t('untuk menyimpan wishlist, menambah produk ke tas, dan menyelesaikan checkout. Akun baru selalu memiliki peran User.')}
              </p>

              <form className="auth__form" onSubmit={handleSubmit} noValidate>
                <div className="auth__grid">
                  <div className="field--full">
                    <TextField
                      id="reg-name"
                      label={t('Nama lengkap')}
                      icon={UserRound}
                      type="text"
                      autoComplete="name"
                      placeholder={t('Contoh: Rani Kusuma')}
                      value={form.name}
                      onChange={(event) => updateField('name', event.target.value)}
                      error={errors.name ? t(errors.name) : ''}
                    />
                  </div>
                  <TextField
                    id="reg-email"
                    label="Email"
                    icon={Mail}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="nama@email.com"
                    value={form.email}
                    onChange={(event) => updateField('email', event.target.value)}
                    error={errors.email ? t(errors.email) : ''}
                  />
                  <TextField
                    id="reg-phone"
                    label={t('Nomor telepon')}
                    icon={Phone}
                    optional
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="0812-3456-7890"
                    value={form.phone}
                    onChange={(event) => updateField('phone', event.target.value)}
                    error={errors.phone ? t(errors.phone) : ''}
                  />
                  <PasswordField
                    id="reg-password"
                    label={t('Kata sandi')}
                    autoComplete="new-password"
                    placeholder={t('Min. 8 karakter')}
                    value={form.password}
                    onChange={(event) => updateField('password', event.target.value)}
                    error={errors.password ? t(errors.password) : ''}
                  />
                  <PasswordField
                    id="reg-confirm"
                    label={t('Ulangi kata sandi')}
                    autoComplete="new-password"
                    placeholder={t('Ketik ulang kata sandi')}
                    value={form.confirmPassword}
                    onChange={(event) => updateField('confirmPassword', event.target.value)}
                    error={errors.confirmPassword ? t(errors.confirmPassword) : ''}
                  />
                </div>

                <ul className="password-rules" aria-label={t('Syarat kata sandi')}>
                  {PASSWORD_RULES.map((rule) => {
                    const passed = rule.test(passwordValue)
                    return (
                      <li key={rule.id} className={classNames('password-rule', passed && 'is-ok')}>
                        <span className="password-rule__dot" aria-hidden="true">
                          {passed ? <Check size={11} strokeWidth={2.6} /> : null}
                        </span>
                        {t(rule.label)}
                        <span className="sr-only">{passed ? ` — ${t('terpenuhi')}` : ` — ${t('belum terpenuhi')}`}</span>
                      </li>
                    )
                  })}
                </ul>

                {formError ? (
                  <div className="auth-alert" id="reg-form-error" role="alert" tabIndex={-1}>
                    <AlertCircle size={18} strokeWidth={1.9} aria-hidden="true" />
                    <span>{t(formError)}</span>
                  </div>
                ) : null}

                <button type="submit" className="btn btn--primary btn--lg auth__submit" disabled={submitting}>
                  <UserPlus size={18} strokeWidth={1.8} aria-hidden="true" />
                  <span>{submitting ? t('Membuat akun…') : t('Daftar Sebagai User')}</span>
                </button>
              </form>

              <p className="auth__switch">
                {t('Sudah punya akun?')} <a href={loginHref}>{t('Masuk di sini')}</a>
              </p>
              <p className="auth__switch auth__switch--muted">
                {t('Ingin mencoba peran Admin? Gunakan akun demo di')} <a href={loginHref}>{t('halaman Masuk')}</a>.
              </p>

              <div className="auth__note">
                <Info size={15} strokeWidth={1.8} aria-hidden="true" />
                <p>
                  {t('Akun baru disimpan di database backend KANA dengan kata sandi ter-hash (scrypt), lalu Anda langsung masuk sebagai User. Ini purwarupa — jangan gunakan kata sandi asli.')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
