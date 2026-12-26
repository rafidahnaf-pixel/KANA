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

export function AuthRequired({ next = '/akun' }) {
  const loginHref = `#/masuk?next=${encodeURIComponent(next)}`
  return (
    <section className="gate" aria-labelledby="gate-title">
      <div className="container">
        <div className="gate__inner">
          <span className="gate__icon" aria-hidden="true">
            <LockKeyhole size={28} strokeWidth={1.5} />
          </span>
          <span className="eyebrow eyebrow--plain">Area Akun</span>
          <h1 id="gate-title" className="gate__title">
            Masuk untuk melihat <em>akun Anda.</em>
          </h1>
          <p className="gate__text">
            Halaman ini menampilkan profil, riwayat pesanan, dan data pengiriman Anda. Masuk atau
            buat akun user terlebih dahulu untuk melanjutkan.
          </p>
          <div className="gate__actions">
            <a href={loginHref} className="btn btn--primary btn--lg">
              <LogIn size={18} strokeWidth={1.8} aria-hidden="true" />
              Masuk
            </a>
            <a href="#/daftar" className="btn btn--outline btn--lg">
              <UserPlus size={18} strokeWidth={1.8} aria-hidden="true" />
              Buat Akun Baru
            </a>
          </div>
          <p className="gate__note">
            Belum ingin masuk? Anda tetap dapat{' '}
            <a href="#/shop">menjelajahi koleksi</a> sebagai tamu.
          </p>
        </div>
      </div>
    </section>
  )
}

export function AdminRequired() {
  return (
    <section className="gate" aria-labelledby="gate-title">
      <div className="container">
        <div className="gate__inner">
          <span className="gate__icon" aria-hidden="true">
            <ShieldCheck size={28} strokeWidth={1.5} />
          </span>
          <span className="eyebrow eyebrow--plain">Area Terbatas — Admin</span>
          <h1 id="gate-title" className="gate__title">
            Masuk sebagai admin untuk <em>mengelola katalog dan pesanan.</em>
          </h1>
          <p className="gate__text">
            Dasbor pengelolaan produk dan pemrosesan pesanan hanya dapat diakses oleh akun dengan
            peran Admin. Tamu hanya dapat menjelajahi storefront, sedangkan akun user digunakan untuk
            berbelanja dan memantau pesanannya sendiri.
          </p>
          <div className="gate__actions">
            <a href="#/masuk?next=%2Fadmin" className="btn btn--primary btn--lg">
              <LogIn size={18} strokeWidth={1.8} aria-hidden="true" />
              Masuk sebagai Admin
            </a>
            <a href="#/shop" className="btn btn--outline btn--lg">
              Kembali ke Toko
            </a>
          </div>
          <p className="gate__hint">
            <strong>Akun demo admin:</strong> admin@kana.id · kata sandi admin123
          </p>
        </div>
      </div>
    </section>
  )
}

export function AdminDenied({ user, onLogout }) {
  return (
    <section className="gate" aria-labelledby="gate-title">
      <div className="container">
        <div className="gate__inner gate__inner--wide">
          <span className="gate__icon gate__icon--danger" aria-hidden="true">
            <ShieldAlert size={28} strokeWidth={1.5} />
          </span>
          <span className="eyebrow eyebrow--plain">Akses Ditolak — 403</span>
          <h1 id="gate-title" className="gate__title">
            Halaman ini khusus <em>Admin.</em>
          </h1>
          <p className="gate__text">
            Anda masuk sebagai <strong>{user.name}</strong> dengan peran{' '}
            <span className="role-tag role-tag--user">User</span>. Akun user dapat berbelanja,
            membatalkan pesanan yang masih Diproses, dan melihat riwayat pesanannya, tetapi tidak
            dapat mengelola katalog maupun memproses pesanan pembeli lain.
          </p>

          <div className="gate__roles">
            <div className="gate__role-card">
              <span className="gate__role-card-head">
                <ShoppingBag size={17} strokeWidth={1.7} aria-hidden="true" />
                Peran Anda — User
              </span>
              <ul>
                <li>Menambah produk ke tas dan melakukan checkout</li>
                <li>Menyimpan wishlist serta memantau status pesanan</li>
                <li>Membatalkan pesanan sendiri selama masih Diproses</li>
              </ul>
            </div>
            <div className="gate__role-card gate__role-card--locked">
              <span className="gate__role-card-head">
                <LayoutDashboard size={17} strokeWidth={1.7} aria-hidden="true" />
                Khusus Admin
              </span>
              <ul>
                <li>Menambah, mengubah, dan menghapus produk</li>
                <li>Mengatur harga, stok, status tayang, dan gambar</li>
                <li>Melihat dan memproses pesanan seluruh user</li>
              </ul>
            </div>
          </div>

          <div className="gate__actions">
            <a href="#/" className="btn btn--primary btn--lg">
              Kembali ke Toko
              <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
            </a>
            <a href="#/akun" className="btn btn--outline btn--lg">
              Buka Akun Saya
            </a>
          </div>
          <button
            type="button"
            className="gate__switch"
            onClick={() => onLogout({ redirect: '/masuk?next=/admin' })}
          >
            Keluar &amp; masuk dengan akun admin
          </button>
        </div>
      </div>
    </section>
  )
}
