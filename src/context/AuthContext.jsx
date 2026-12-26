import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/* Akun demo ditampilkan di halaman masuk agar tiap peran dapat dicoba.
   Autentikasi diproses backend dengan hash scrypt dan cookie sesi HttpOnly. */
export const DEMO_ACCOUNTS = [
  {
    role: 'admin',
    label: 'Admin',
    name: 'Admin KANA',
    email: 'admin@kana.id',
    password: 'admin123',
    description: 'Kelola produk, harga, stok, ketersediaan katalog, dan proses pesanan.',
  },
  {
    role: 'user',
    label: 'User',
    name: 'Rani Kusuma',
    email: 'rani@kana.id',
    password: 'user123',
    description: 'Belanja, simpan wishlist, checkout, dan pantau pesanan.',
  },
]

export function safeNextPath(raw, fallback = '/') {
  if (typeof raw !== 'string') return fallback
  const value = raw.trim().slice(0, 400)
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\') || value.includes('#')) {
    return fallback
  }
  const pathOnly = value.split('?')[0].replace(/\/+$/, '') || '/'
  if (pathOnly === '/masuk' || pathOnly === '/daftar') return fallback
  return value
}

/** Menentukan halaman tujuan setelah masuk/daftar, sesuai peran pengguna. */
export function postAuthDestination(role, next) {
  const fallback = role === 'admin' ? '/admin' : '/'
  const destination = safeNextPath(next, fallback)
  if (destination === '/') return fallback
  // Akun non-admin yang mencoba membuka area admin diarahkan ke beranda.
  if (destination.split('?')[0] === '/admin' && role !== 'admin') return '/'
  return destination
}

export function authUrl(path, params = {}) {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, value)
  })
  const query = search.toString()
  return `#${path}${query ? `?${query}` : ''}`
}

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    api
      .get('/api/auth/me', { signal: controller.signal })
      .then((data) => {
        if (active) setUser(data?.user || null)
      })
      .catch((error) => {
        if (error?.name === 'AbortError') return
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setAuthReady(true)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [])

  const login = useCallback(async ({ email, password }) => {
    try {
      const data = await api.post('/api/auth/login', { email, password })
      setUser(data.user)
      return { ok: true, user: data.user }
    } catch (error) {
      return { ok: false, error: error.message }
    }
  }, [])

  const register = useCallback((input) => {
    const source = input && typeof input === 'object' ? input : {}
    const name = String(source.name ?? '').trim().replace(/\s+/g, ' ')
    const email = String(source.email ?? '').trim().toLowerCase()
    const phone = String(source.phone ?? '').trim()
    const password = String(source.password ?? '')
    const confirmPassword = String(source.confirmPassword ?? '')
    const errors = {}

    if (name.length < 3) errors.name = 'Nama lengkap minimal 3 karakter.'
    else if (name.length > 60) errors.name = 'Nama lengkap maksimal 60 karakter.'

    if (!email) errors.email = 'Email wajib diisi.'
    else if (!EMAIL_PATTERN.test(email)) {
      errors.email = 'Masukkan alamat email yang valid, contoh: nama@email.com.'
    }

    if (phone) {
      const digits = phone.replace(/\D/g, '')
      if (digits.length < 9 || digits.length > 15) errors.phone = 'Nomor telepon harus 9–15 digit angka.'
    }

    if (!password) errors.password = 'Kata sandi wajib dibuat.'
    else if (password.length < 8) errors.password = 'Kata sandi minimal 8 karakter.'
    else if (password.length > 72) errors.password = 'Kata sandi maksimal 72 karakter.'
    else if (!/(?=.*[A-Za-z])(?=.*\d)/.test(password)) {
      errors.password = 'Kata sandi harus mengandung setidaknya satu huruf dan satu angka.'
    }

    if (!confirmPassword) errors.confirmPassword = 'Ulangi kata sandi Anda.'
    else if (confirmPassword !== password) errors.confirmPassword = 'Konfirmasi kata sandi belum sama.'

    if (Object.keys(errors).length > 0) return Promise.resolve({ ok: false, errors })

    return api
      .post('/api/auth/register', { name, email, phone, password, confirmPassword })
      .then((data) => {
        setUser(data.user)
        return { ok: true, user: data.user }
      })
      .catch((error) => {
        if (error?.status === 422 && error.data?.errors) {
          return { ok: false, errors: error.data.errors }
        }
        return { ok: false, errors: { form: error.message } }
      })
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout')
    } catch {
      // Sesi lokal tetap dibersihkan agar pengguna tidak tertahan di akun.
    }
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({
      user,
      authReady,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'admin',
      isUser: user?.role === 'user',
      login,
      register,
      logout,
    }),
    [user, authReady, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth harus dipakai di dalam AuthProvider')
  return context
}
