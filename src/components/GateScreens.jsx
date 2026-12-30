import {
  ArrowRight,
  LayoutDashboard,
  LockKeyhole,
  LogIn,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  UserPlus,
} from 'lucide-react'
import { useI18n } from '../context/I18nContext'

export function AuthRequired({ next = '/akun' }) {
  const { t } = useI18n()
  const loginHref = `#/masuk?next=${encodeURIComponent(next)}`
  return (
    <section className="gate" aria-labelledby="gate-title">
      <div className="container">
        <div className="gate__inner">
          <span className="gate__icon" aria-hidden="true">
            <LockKeyhole size={28} strokeWidth={1.5} />
          </span>
          <span className="eyebrow eyebrow--plain">{t('Area Akun')}</span>
          <h1 id="gate-title" className="gate__title">
            {t('Masuk untuk melihat')} <em>{t('akun Anda.')}</em>
          </h1>
          <p className="gate__text">
            {t('Halaman ini menampilkan profil, riwayat pesanan, dan data pengiriman Anda. Masuk atau buat akun user terlebih dahulu untuk melanjutkan.')}
          </p>
          <div className="gate__actions">
            <a href={loginHref} className="btn btn--primary btn--lg">
              <LogIn size={18} strokeWidth={1.8} aria-hidden="true" />
              {t('Masuk')}
            </a>
            <a href="#/daftar" className="btn btn--outline btn--lg">
              <UserPlus size={18} strokeWidth={1.8} aria-hidden="true" />
              {t('Buat Akun Baru')}
            </a>
          </div>
          <p className="gate__note">
            {t('Belum ingin masuk? Anda tetap dapat')}{' '}
            <a href="#/shop">{t('menjelajahi koleksi')}</a> {t('sebagai tamu.')}
          </p>
        </div>
      </div>
    </section>
  )
}

export function AdminRequired() {
  const { t } = useI18n()
  return (
    <section className="gate" aria-labelledby="gate-title">
      <div className="container">
        <div className="gate__inner">
          <span className="gate__icon" aria-hidden="true">
            <ShieldCheck size={28} strokeWidth={1.5} />
          </span>
          <span className="eyebrow eyebrow--plain">{t('Area Terbatas — Admin')}</span>
          <h1 id="gate-title" className="gate__title">
            {t('Masuk sebagai admin untuk')} <em>{t('mengelola katalog dan pesanan.')}</em>
          </h1>
          <p className="gate__text">
            {t('Dasbor pengelolaan produk dan pemrosesan pesanan hanya dapat diakses oleh akun dengan peran Admin. Tamu hanya dapat menjelajahi storefront, sedangkan akun user digunakan untuk berbelanja dan memantau pesanannya sendiri.')}
          </p>
          <div className="gate__actions">
            <a href="#/masuk?next=%2Fadmin" className="btn btn--primary btn--lg">
              <LogIn size={18} strokeWidth={1.8} aria-hidden="true" />
              {t('Masuk sebagai Admin')}
            </a>
            <a href="#/shop" className="btn btn--outline btn--lg">
              {t('Kembali ke Toko')}
            </a>
          </div>
          <p className="gate__hint">
            <strong>{t('Akun demo admin:')}</strong> admin@kana.id · {t('kata sandi')} admin123
          </p>
        </div>
      </div>
    </section>
  )
}

export function AdminDenied({ user, onLogout }) {
  const { t } = useI18n()
  return (
    <section className="gate" aria-labelledby="gate-title">
      <div className="container">
        <div className="gate__inner gate__inner--wide">
          <span className="gate__icon gate__icon--danger" aria-hidden="true">
            <ShieldAlert size={28} strokeWidth={1.5} />
          </span>
          <span className="eyebrow eyebrow--plain">{t('Akses Ditolak — 403')}</span>
          <h1 id="gate-title" className="gate__title">
            {t('Halaman ini khusus')} <em>Admin.</em>
          </h1>
          <p className="gate__text">
            {t('Anda masuk sebagai')} <strong>{user.name}</strong> {t('dengan peran')}{' '}
            <span className="role-tag role-tag--user">User</span>.{' '}
            {t('Akun user dapat berbelanja, membatalkan pesanan yang masih Diproses, dan melihat riwayat pesanannya, tetapi tidak dapat mengelola katalog maupun memproses pesanan pembeli lain.')}
          </p>

          <div className="gate__roles">
            <div className="gate__role-card">
              <span className="gate__role-card-head">
                <ShoppingBag size={17} strokeWidth={1.7} aria-hidden="true" />
                {t('Peran Anda — User')}
              </span>
              <ul>
                <li>{t('Menambah produk ke tas dan melakukan checkout')}</li>
                <li>{t('Menyimpan wishlist serta memantau status pesanan')}</li>
                <li>{t('Membatalkan pesanan sendiri selama masih Diproses')}</li>
              </ul>
            </div>
            <div className="gate__role-card gate__role-card--locked">
              <span className="gate__role-card-head">
                <LayoutDashboard size={17} strokeWidth={1.7} aria-hidden="true" />
                {t('Khusus Admin')}
              </span>
              <ul>
                <li>{t('Menambah, mengubah, dan menghapus produk')}</li>
                <li>{t('Mengatur harga, stok, status tayang, dan gambar')}</li>
                <li>{t('Melihat dan memproses pesanan seluruh user')}</li>
              </ul>
            </div>
          </div>

          <div className="gate__actions">
            <a href="#/" className="btn btn--primary btn--lg">
              {t('Kembali ke Toko')}
              <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
            </a>
            <a href="#/akun" className="btn btn--outline btn--lg">
              {t('Buka Akun Saya')}
            </a>
          </div>
          <button
            type="button"
            className="gate__switch"
            onClick={() => onLogout({ redirect: '/masuk?next=/admin' })}
          >
            {t('Keluar & masuk dengan akun admin')}
          </button>
        </div>
      </div>
    </section>
  )
}
