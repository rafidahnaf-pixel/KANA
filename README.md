# KANA — Atelier Aksesori

Storefront editorial untuk merek aksesori premium fiktif **KANA**: jam tangan, tas kulit, kacamata, dan perhiasan dalam batch kecil. Dibangun dengan React 19, Vite 6, dan CSS murni di sisi depan, serta backend **Express 5 + SQLite (`node:sqlite`)** di sisi server: autentikasi berbasis sesi, katalog tersimpan di server, dan pesanan yang benar-benar dapat diproses Admin.

> **Catatan:** ini adalah purwarupa demonstrasi, bukan toko produksi. Akun, katalog, dan pesanan tersimpan di database server serta diproses sesuai peran, tetapi **pembayaran (termasuk QRIS) dan pengiriman tetap disimulasikan** — tidak ada transaksi nyata, nomor kartu, atau produk fisik yang dikirim.

## Menjalankan

Butuh **Node.js 24+** (disarankan; memerlukan modul bawaan `node:sqlite`) dan npm.

```bash
npm install
npm run dev       # API di http://127.0.0.1:3001 + Vite di http://localhost:5173 (proxy /api)
```

Build dan jalankan versi produksi dari satu server:

```bash
npm run build     # hasil di folder dist/
npm start         # Express menyajikan API + dist di http://127.0.0.1:3001
```

Skrip lain:

```bash
npm test          # 8 pengujian integrasi backend (node --test) memakai database sementara
npm run preview   # pratinjau hasil build via Vite di http://localhost:4173 (proxy /api ke 3001)
npm run dev:api   # hanya backend (node --watch)
npm run dev:web   # hanya frontend
```

Konfigurasi lewat variabel lingkungan (opsional):

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `PORT` | `3001` | Port server Express |
| `HOST` | `127.0.0.1` | Alamat ikat server |
| `KANA_DB_PATH` | `data/kana.sqlite` | Lokasi file database SQLite (dibuat otomatis & di-seed saat pertama kali) |
| `KANA_COOKIE_SECURE` | nonaktif | `1` untuk menambahkan atribut `Secure` pada cookie sesi (wajib di balik HTTPS produksi) |
| `KANA_HSTS` | nonaktif | `1` untuk mengaktifkan header HSTS |

Folder `data/` berisi database dan tidak di-commit (lihat `.gitignore`). Menghapus `data/kana.sqlite` mengembalikan seluruh akun, katalog, dan pesanan ke kondisi awal.

## Akun Demo

Akun contoh di-seed ke database oleh server. Gunakan tombol **“Masuk”** di beranda atau halaman `#/masuk`, lalu pilih kartu akun demo (email & kata sandi terisi otomatis):

| Peran | Nama | Email | Kata sandi | Akses |
| --- | --- | --- | --- | --- |
| **Admin** | Admin KANA | `admin@kana.id` | `admin123` | Dasbor admin (`#/admin`): kelola katalog **dan** proses/batalkan pesanan seluruh user |
| **User** | Rani Kusuma | `rani@kana.id` | `user123` | Berbelanja penuh: tas, wishlist, checkout, memantau, dan membatalkan pesanannya sendiri |

Pendaftaran mandiri di `#/daftar` selalu membuat akun dengan peran **User** (server mengabaikan `role` dari klien), memvalidasi email unik tanpa peka huruf besar/kecil, dan langsung membuat sesi.

## Peran & Hak Akses

| Kemampuan | Tamu | User | Admin |
| --- | :---: | :---: | :---: |
| Melihat beranda, katalog, produk, pencarian, jurnal | ✅ | ✅ | ✅ |
| Menambah tas, wishlist, checkout | ❌ (diarahkan masuk) | ✅ | ❌ (diarahkan ke dasbor) |
| Membuka `#/akun` | ❌ → halaman masuk | ✅ (profil + pesanan sendiri) | ✅ (panel info admin + tautan dasbor) |
| Melihat pesanan sendiri & membatalkannya saat **Diproses** | ❌ | ✅ | — |
| Membuka `#/admin` & mengelola katalog | ❌ → halaman masuk | ❌ → halaman akses ditolak | ✅ |
| Melihat seluruh pesanan & mengubah statusnya | ❌ | ❌ | ✅ |

- **Tamu** dapat menjelajah katalog. Tombol tambah ke tas, wishlist, dan beli menampilkan notifikasi untuk masuk; setelah masuk, pengunjung dikembalikan ke halaman asal (`?next=...`, hanya path internal yang aman).
- **Admin** melihat tombol **Dasbor Admin** di header. Jika mencoba berbelanja dari storefront, muncul notifikasi *“Akun Admin hanya mengelola katalog. Masuk sebagai user untuk berbelanja.”* dengan tombol **Dasbor Admin**.
- **User** yang membuka `#/admin` melihat halaman **Akses ditolak** dengan penjelasan peran (termasuk bahwa pemrosesan pesanan khusus Admin) dan tombol **“Keluar & masuk dengan akun admin”**.
- Pengguna yang sudah masuk dan membuka `#/masuk` atau `#/daftar` dialihkan otomatis sesuai perannya (Admin → `#/admin`, User → `#/` atau `?next=`).

Semua aturan peran ditegakkan **di server** (`requireRole`) — antarmuka hanya mencerminkan hasilnya. Tamu yang memanggil endpoint terproteksi mendapat `401`, peran yang salah mendapat `403`.

## Halaman & Rute

Routing memakai hash (`#/...`), jadi seluruh halaman adalah SPA yang dilayani Express dari `dist/`.

| Rute | Isi |
| --- | --- |
| `#/` | Beranda: hero, marquee, kategori, tab bestseller, Nocturne, filosofi, testimoni, jurnal, newsletter |
| `#/shop` | Katalog 16 produk dengan filter kategori, rentang harga, pencarian, dan pengurutan (`?category=`, `?price=`, `?q=`, `?sort=`) |
| `#/product/:slug` | Halaman produk: galeri, pilihan warna, jumlah, aksesori pembelian, spesifikasi, perawatan, pengiriman, produk terkait |
| `#/journal` | Jurnal: artikel unggulan, arsip 6 artikel, CTA |
| `#/masuk`, `#/daftar` | Halaman masuk dan pendaftaran (akun demo, validasi server, tampilkan/sembunyikan kata sandi) |
| `#/akun` | Profil, status & linimasa pesanan milik User (atau panel info untuk Admin) |
| `#/admin` | Dasbor Admin tab **Katalog Produk** |
| `#/admin?tab=pesanan` | Dasbor Admin tab **Pesanan Masuk**: ringkasan, filter/pencarian, detail, dan pemrosesan status |

Rute lain menampilkan halaman 404 yang ramah.

## Alur Pesanan

Status disimpan sebagai kunci bahasa Inggris di database dan ditampilkan dalam bahasa Indonesia:

| Kunci | Label | Dapat beralih ke | Oleh |
| --- | --- | --- | --- |
| `processing` | Diproses | `packed`, `cancelled` | Admin (packed/cancelled), User (cancelled) |
| `packed` | Dikemas | `shipped`, `cancelled` | Admin |
| `shipped` | Dikirim | `completed` | Admin |
| `completed` | Selesai | — (akhir) | — |
| `cancelled` | Dibatalkan | — (akhir) | — |

1. **Checkout (User).** Saat menekan **Buat Pesanan**, browser hanya mengirim `customer`, `shippingId`, `paymentId`, `isGift`, `giftNote`, dan `items: [{ productId, color, qty }]`. Server mengambil harga, nama, kategori, dan gambar produk dari database, memvalidasi alamat & item, lalu **menghitung ulang** subtotal, ongkir (gratis di atas Rp1.500.000), dan total di dalam transaksi `BEGIN IMMEDIATE`. Stok diperiksa per produk (gabungan semua warna) dan dikurangi secara atomik; bila stok kurang, seluruh transaksi digulung balik dan klien menerima `409 INSUFFICIENT_STOCK`.
2. **Tercatat dengan status Diproses.** Server membuat nomor pesanan `KN-YYMMDD-XXXXXX`, menyimpan snapshot item, estimasi tiba, serta kejadian pertama di linimasa (`order_events`), lalu mengembalikan pesanan lengkap. Keranjang dikosongkan dan katalog di-refresh.
3. **Pemrosesan (Admin).** Di tab **Pesanan Masuk**, Admin melihat seluruh pesanan semua user lengkap dengan akun pemesan, alamat, item, total, dan linimasa. Admin dapat memajukan status (tombol cepat di kartu atau di modal detail) dengan **catatan status opsional** (maks. 240 karakter; kosong = catatan bawaan), atau membatalkan pesanan saat masih **Diproses/Dikemas**.
4. **Pembatalan & stok.** Pembatalan oleh Admin maupun User mengembalikan stok seluruh item dalam transaksi yang sama dan mencatat kejadian pembatalan. User hanya dapat membatalkan pesanannya sendiri saat masih **Diproses**; jika Admin sudah mengemasnya, server menolak dengan `409` dan UI menyinkronkan ulang data.
5. **Linimasa.** Setiap perubahan status mencatat aktor (`Admin KANA` / `Pembeli`), nama, catatan, dan waktu. User melihat linimasa yang sama di `#/akun` dan dapat memuat ulang halaman tanpa kehilangan data karena semuanya berasal dari server.

Pembayaran **tidak pernah** diproses: status pembayaran bukan bagian dari alur, dan tidak ada integrasi payment gateway.

## Dasbor Admin (`#/admin`)

Dua tab dengan URL yang dapat dibagikan:

### Tab Katalog Produk (`#/admin`)

- **Ringkasan katalog**: total produk, tayang aktif, draft, dan jumlah yang perlu perhatian (habis atau stok menipis ≤ 5 unit).
- **Daftar produk**: pencarian nama/kategori/label/tagline/slug, filter kategori & status tayang, urutan terbaru, sorotan baris setelah perubahan, tombol **Reset filter**.
- **Tambah & ubah produk** dalam satu modal dengan 5 bagian: informasi dasar (nama, kategori, label, harga jual, harga coret, stok, status **Aktif/Draft**, unggulan), cerita produk, pilihan warna 1–4, gambar dari pustaka sesuai kategori, dan 1–8 baris spesifikasi.
- **Validasi server** dikembalikan per kolom (`422` dengan objek `errors`), ditampilkan inline, fokus otomatis ke kolom bermasalah pertama, `aria-invalid`/`aria-describedby`, serta pratinjau format Rupiah. Tombol simpan menampilkan status memproses dan dinonaktifkan selama permintaan berjalan.
- **Slug & ID** dibuat server dari nama produk (unik). Produk **draft** tidak tampil di storefront/pencarian/URL produk; produk aktif langsung tampil.
- **Hapus dengan konfirmasi** + notifikasi **Urungkan** (endpoint restore). **Kembalikan katalog awal** mengembalikan 16 produk contoh; riwayat pesanan tidak ikut terhapus karena menyimpan snapshot item sendiri.
- **Penjagaan perubahan**: menutup modal yang sudah diubah menampilkan pilihan **Lanjut mengedit** atau **Buang perubahan**.

### Tab Pesanan Masuk (`#/admin?tab=pesanan`)

- **Ringkasan pesanan**: total, Diproses (disorot bila ada), dalam pengiriman (Dikemas + Dikirim), dan Selesai (termasuk jumlah dibatalkan).
- **Pencarian & filter**: cari nomor pesanan, nama/email/akun, kota/provinsi, produk, kurir, atau metode pembayaran; chip status cepat (Semua, Diproses, Dikemas, Dikirim, Selesai, Dibatalkan) yang tersinkron dengan dropdown.
- **Kartu pesanan**: nomor + waktu dibuat, badge status, data pelanggan, ringkasan item (maks. 3 + jumlah lainnya), total, serta tombol cepat untuk status maju berikutnya (**Kemas Pesanan → Tandai Dikirim → Tandai Selesai**).
- **Modal detail pesanan**: data pelanggan & pengiriman, informasi pembayaran (ditandai simulasi) dan estimasi tiba, daftar item lengkap, rincian subtotal/ongkir/total, linimasa status lengkap, kolom catatan status, tombol maju, dan **Batalkan Pesanan** dengan dialog konfirmasi tersendiri.
- **Status muat**: indikator memuat, pesan galat dengan tombol **Coba Lagi/Muat Ulang**, keadaan kosong, dan pesan bila filter tidak menemukan hasil. Galat `404/409` memicu muat ulang daftar agar layar tidak tertinggal dari server.

## Fitur Belanja (User)

- **Keranjang**: drawer dengan progres gratis pengiriman, stepper jumlah (dibatasi stok, maks. 5 per varian), hapus dengan *Undo*, subtotal, dan lanjut ke checkout.
- **Wishlist**: simpan dari kartu maupun halaman produk, pindahkan ke keranjang atau hapus dari drawer wishlist.
- **Pencarian langsung & lihat cepat**: overlay pencarian dengan hasil instan; modal quick view dengan pilihan warna, jumlah, dan tautan ke halaman produk.
- **Checkout 3 langkah**: data pengiriman terisi otomatis dari akun, validasi klien + server (galat alamat dari server dikembalikan ke langkah pengiriman dan difokuskan), pilihan kurir (Reguler/Ekspres/Prioritas Jabodetabek), opsi hadiah, metode pembayaran (BCA Virtual Account, QRIS, kartu kredit/debit), ringkasan, dan layar konfirmasi dari pesanan yang dikembalikan server (nomor, estimasi tiba, total). Tombol **Buat Pesanan** menampilkan status memproses dan menonaktifkan navigasi selama pengiriman.
- **QRIS (simulasi, lokal di peramban)**: saat **QRIS** dipilih, panel menampilkan kode QR yang dibuat sepenuhnya di peramban dari payload TLV EMVCo/QRIS dinamis dengan CRC16-CCITT, nominal mengikuti total termasuk ongkir, merchant & NMID demo. Kode tidak terhubung ke GoPay, bank, acquirer, atau penyedia pembayaran mana pun dan tidak dapat dipakai untuk transaksi nyata. Backend tidak pernah melihat atau memvalidasi kode QR; yang disimpan hanya `paymentId: 'qris'` sebagai label.
- **Akun & riwayat**: kartu pesanan dengan badge status berwarna (Diproses, Dikemas, Dikirim, Selesai, Dibatalkan), data pengiriman/pembayaran/estimasi, linimasa kejadian, tombol **Batalkan Pesanan** (hanya saat Diproses) dengan dialog konfirmasi, status muat, galat dengan tombol **Coba Lagi**, dan keadaan kosong.
- **Modal konten**: artikel jurnal dan halaman informasi (FAQ, pengiriman & retur, perawatan, kontak, tentang, keberlanjutan, privasi, syarat & ketentuan).

## API Backend

Semua respons API memakai `Cache-Control: no-store` dan JSON. Galat berbentuk `{ error, errors?, code? }` dengan status HTTP yang sesuai.

| Metode | Path | Akses | Fungsi |
| --- | --- | --- | --- |
| `GET` | `/api/health` | publik | Status server |
| `POST` | `/api/auth/login` | publik | Masuk (`email`, `password`); dibatasi 8 percobaan gagal / 10 menit per email+IP |
| `POST` | `/api/auth/register` | publik | Daftar (`name`, `email`, `phone?`, `password`, `confirmPassword`); selalu peran `user`; dibatasi 20 / 10 menit per IP |
| `POST` | `/api/auth/logout` | publik | Hapus sesi di server & cookie |
| `GET` | `/api/auth/me` | publik | Profil sesi aktif atau `null` |
| `GET` | `/api/products` | publik | Produk aktif (storefront); `?scope=all` khusus Admin termasuk draft |
| `POST` | `/api/admin/products` | Admin | Tambah produk (`201`) |
| `PUT` | `/api/admin/products/:id` | Admin | Ubah produk |
| `DELETE` | `/api/admin/products/:id` | Admin | Hapus produk (mengembalikan produk terhapus untuk Undo) |
| `POST` | `/api/admin/products/restore` | Admin | Pulihkan produk yang dihapus |
| `POST` | `/api/admin/catalog/reset` | Admin | Kembalikan katalog ke 16 produk contoh |
| `POST` | `/api/orders` | User | Buat pesanan (`201`); total, harga, stok, dan nomor dihitung server |
| `GET` | `/api/orders` | User | Daftar pesanan milik user yang masuk |
| `POST` | `/api/orders/:id/cancel` | User | Batalkan pesanan sendiri yang masih `processing` |
| `GET` | `/api/admin/orders` | Admin | Semua pesanan (dengan akun pemesan & linimasa) + `summary` |
| `GET` | `/api/admin/orders/:id` | Admin | Detail satu pesanan |
| `PATCH` | `/api/admin/orders/:id/status` | Admin | Ubah status (`{ status, note? }`) sesuai alur |

Contoh permintaan pembuatan pesanan:

```json
{
  "customer": {
    "fullName": "Rani Kusuma",
    "email": "rani@kana.id",
    "phone": "081234567890",
    "address": "Jl. Senopati No. 12, Kebayoran Baru",
    "city": "Jakarta Selatan",
    "province": "DKI Jakarta",
    "postalCode": "12190",
    "notes": "Titip di resepsionis"
  },
  "shippingId": "reguler",
  "paymentId": "qris",
  "isGift": false,
  "giftNote": "",
  "items": [{ "productId": "aria-automatic-36", "color": "Gold / Ivory", "qty": 1 }]
}
```

Harga, nama produk, ongkir, dan total di body permintaan (jika dikirim) diabaikan.

## Penyimpanan

**Server — SQLite (`data/kana.sqlite`, dibuat oleh `server/db.js`):**

| Tabel | Isi |
| --- | --- |
| `users` | Akun (nama, email unik, telepon, peran `admin`/`user`, hash scrypt, waktu dibuat) |
| `sessions` | Hash token sesi, user, waktu dibuat & kedaluwarsa (7 hari) |
| `products` | ID/slug, dokumen JSON produk (dinormalisasi dengan `sanitizeProduct`), waktu dibuat/diubah |
| `orders` | Pesanan: pemilik, status, snapshot pelanggan & item, ongkir, total, estimasi, waktu |
| `order_events` | Linimasa: status, catatan, aktor, peran aktor, waktu |
| `meta` | Penanda seed (mis. katalog awal sudah di-seed) |

**Peramban — `localStorage` per user (hanya peran `user`):**

| Kunci | Isi |
| --- | --- |
| `kana.cart.v1.<userId>` | Isi tas |
| `kana.wishlist.v1.<userId>` | Wishlist |

Kunci lama `kana.users.v1`, `kana.session.v1`, `kana.catalog.v1`, dan `kana.orders.v1.<userId>` tidak lagi dipakai; data lama yang masih ada di peramban boleh dihapus. Keranjang/wishlist tidak dikirim ke server sampai checkout dan tidak tersinkron antar perangkat.

## Keamanan & Batasan Purwarupa

- **Kata sandi** di-hash dengan `scrypt` + salt acak per akun (64 byte) dan diverifikasi dengan `timingSafeEqual`. Panjang 8–72 karakter, harus mengandung huruf dan angka. Respons tidak pernah memuat hash.
- **Sesi** memakai token acak 32 byte; yang disimpan di database hanya hash SHA-256-nya. Cookie `kana_session` bersifat `HttpOnly`, `SameSite=Lax`, `Path=/`, umur 7 hari; `Secure` diaktifkan lewat `KANA_COOKIE_SECURE=1` saat memakai HTTPS. Logout menghapus baris sesi dan cookie. Tidak ada token di JavaScript/localStorage, sehingga tidak rentan terhadap pencurian via XSS baca-storage (tetap patuhi CSP).
- **Otorisasi & integritas data** ditegakkan server: `helmet` dengan CSP ketat (`default-src 'self'`, `frame-ancestors 'none'`, tanpa skrip inline), batas body JSON 256 KB, rate limit login/registrasi, validasi & sanitasi input, peran dari sesi (bukan dari body), serta perhitungan ulang harga/total dan transaksi stok atomik.
- **Batasan yang tersisa (bukan untuk produksi):** belum ada HTTPS/TLS, verifikasi email, reset kata sandi, 2FA, rotasi sesi lanjutan, audit log admin, atau pembayaran nyata. SQLite + memori rate-limit hanya cocok untuk satu proses/single-instance. Kata sandi demo (`admin123`, `user123`) publik — jangan gunakan data pribadi asli.
- **Simulasi yang jelas:** kode QRIS dibuat lokal di peramban dan bukan QRIS resmi/acquirer; pembayaran tidak diproses; pengiriman tidak benar-benar terjadi; estimasi tiba hanya teks informatif. Seluruh data produk, harga, ulasan, alamat, dan kontak bersifat fiktif.

## Aksesibilitas & Responsif

- Skip link, focus trap di setiap dialog, penutupan dengan Escape/klik latar, pengembalian fokus ke pemicu, atribut ARIA (`aria-expanded`, `aria-invalid`, `aria-describedby`, `aria-live`, `role="tablist"/"tab"/"tabpanel"`), dan dukungan `prefers-reduced-motion`.
- Status memuat/ galat diumumkan lewat `aria-live`/`role="alert"`; tombol yang sedang memproses memakai `aria-busy` dan `disabled`.
- Diuji pada lebar 320–1440 px tanpa overflow horizontal: navigasi berubah menjadi drawer, filter katalog dapat dilipat, dasbor Admin berubah menjadi kartu, tab & modal pesanan menyesuaikan layar kecil, dan tiap langkah checkout dimulai dari bagian atas.

## Pengujian

```bash
npm test
```

`server/api.test.js` menjalankan 8 pengujian integrasi terhadap aplikasi Express dengan database SQLite sementara: kesehatan API & katalog publik, login demo & cookie HttpOnly, validasi pendaftaran & email unik & peran paksa `user`, CRUD produk admin termasuk draft/restore/reset, perhitungan total pesanan & pengurangan stok, rollback stok kurang, pembatalan oleh user, serta daftar/ringkasan/alur status/pembatalan oleh admin. Untuk QA manual: jalankan `npm run dev` atau `npm run build && npm start`.

## Struktur

```
index.html
vite.config.js          # proxy /api ke http://127.0.0.1:3001 (dev & preview)
server/
  index.js              # entri server (PORT/HOST, graceful shutdown)
  app.js                # createApp: rute API, validasi, transaksi, helmet, static dist
  db.js                 # skema SQLite (node:sqlite), seed produk & akun demo, helper query
  security.js           # hash scrypt, token sesi, cookie, parsing
  api.test.js           # pengujian integrasi node:test
public/
  favicon.svg
  images/               # foto produk & editorial (lokal)
src/
  main.jsx              # entri React + impor font & stylesheet
  App.jsx               # rute, penjaga peran, orkestrasi overlay, data pesanan
  hooks.js              # routing hash, localStorage, focus trap, Escape
  context/
    AuthContext.jsx     # sesi dari /api/auth/*, login/register/logout async, pengalihan aman
    CatalogContext.jsx  # katalog dari /api/products, CRUD async sesuai peran
  data/
    products.js         # 4 kategori, 16 produk contoh, pustaka gambar, pengiriman
    catalog.js          # normalisasi & validasi produk, batas stok
    content.js          # artikel jurnal, testimoni, pengiriman, pembayaran, provinsi, info
  lib/
    api.js              # fetch JSON same-origin + ApiError
    userStorage.js      # tas & wishlist per pengguna di localStorage
    orders.js           # metadata status, aksi, format waktu
    utils.js            # format IDR/tanggal, diskon
    qris.js             # payload QRIS simulasi (TLV EMVCo, CRC16-CCITT) & matriks QR lokal
  components/           # halaman & potongan UI (AuthPages, AccountPage, AdminPage,
                        # AdminProductForm, ConfirmDialog, GateScreens, CheckoutModal,
                        # QrisPayment, dll.)
  styles/
    base.css            # token warna, tipografi, tombol, boot screen
    chrome.css          # header, kartu produk, pembelian, footer
    home.css            # beranda
    pages.css           # katalog, produk, jurnal
    overlays.css        # drawer, pencarian, quick view, artikel, info
    overlays-checkout.css
    account.css         # halaman masuk/daftar, gerbang peran, akun & linimasa pesanan
    admin.css           # dasbor admin (katalog + pesanan), modal, dialog konfirmasi
    responsive.css      # media query & perangkat sentuh
  styles.css            # impor seluruh stylesheet
```

Font: Instrument Serif dan Manrope Variable (dibundel lewat `@fontsource`, tanpa permintaan ke server luar). Ikon: `lucide-react`. Generator kode QR: `qrcode-generator` (berjalan lokal di peramban).
