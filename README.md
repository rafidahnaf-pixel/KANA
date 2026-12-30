<div align="center">

<img src="docs/banner.svg" alt="KANA — Atelier Aksesori: editorial storefront for a fictional premium accessories house" width="100%" />

<h1>KANA — Atelier Aksesori</h1>

<p><strong>An editorial storefront for a fictional premium accessories house</strong> — watches, leather bags, eyewear and jewelry in small batches.<br />
React 19 + Vite 6 + hand-written CSS on the front, <strong>Express 5 + SQLite (<code>node:sqlite</code>)</strong> on the back: session auth, a server-owned catalog, full checkout with local payments, a shipping calculator, promo codes, buyer reviews, an Admin dashboard with sales reports, and <strong>Indonesian / English</strong> throughout.</p>

<p>
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React-19-1C1A17?style=for-the-badge&amp;logo=react&amp;logoColor=61DAFB&amp;labelColor=B0613C" alt="React 19" /></a>
  <a href="https://vite.dev"><img src="https://img.shields.io/badge/Vite-6-1C1A17?style=for-the-badge&amp;logo=vite&amp;logoColor=white&amp;labelColor=BB8A48" alt="Vite 6" /></a>
  <a href="https://expressjs.com"><img src="https://img.shields.io/badge/Express-5-1C1A17?style=for-the-badge&amp;logo=express&amp;logoColor=white&amp;labelColor=3F6A4F" alt="Express 5" /></a>
  <a href="https://nodejs.org/api/sqlite.html"><img src="https://img.shields.io/badge/SQLite-node%3Asqlite-1C1A17?style=for-the-badge&amp;logo=sqlite&amp;logoColor=white&amp;labelColor=B0613C" alt="SQLite via node:sqlite" /></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/Node.js-24%2B-3F6A4F?style=for-the-badge&amp;logo=nodedotjs&amp;logoColor=white&amp;labelColor=1C1A17" alt="Node.js 24+" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Status-Demo%20prototype-BB8A48?style=for-the-badge&amp;labelColor=1C1A17" alt="Status: demo prototype" />
  <img src="https://img.shields.io/badge/Payments-Local%20methods%20(simulated)-B0613C?style=for-the-badge&amp;labelColor=1C1A17" alt="Payments: local methods, simulated" />
  <img src="https://img.shields.io/badge/Shipping-Calculator%20(simulated)-3F6A4F?style=for-the-badge&amp;labelColor=1C1A17" alt="Shipping: calculator, simulated" />
</p>

<p>
  <img src="https://img.shields.io/badge/Bahasa-Indonesia%20%2B%20English-BB8A48?style=for-the-badge&amp;labelColor=1C1A17" alt="Languages: Indonesian + English" />
  <img src="https://img.shields.io/badge/Mobile-iOS--style%20tab%20bar-3F6A4F?style=for-the-badge&amp;labelColor=1C1A17" alt="Mobile: iOS-style tab bar, no burger menu" />
  <img src="https://img.shields.io/badge/Tests-21%20integration-B0613C?style=for-the-badge&amp;labelColor=1C1A17" alt="Tests: 21 integration tests" />
</p>

<p>
  <img src="https://img.shields.io/badge/Notifications-In--app%20%2B%20simulated%20Email%2FWhatsApp-B0613C?style=for-the-badge&amp;labelColor=1C1A17" alt="Notifications: in-app plus simulated Email and WhatsApp" />
  <img src="https://img.shields.io/badge/Features-5%20crafted%20%2B%203%20extras-BB8A48?style=for-the-badge&amp;labelColor=1C1A17" alt="Features: 5 crafted + 3 extras" />
  <img src="https://img.shields.io/badge/Public%20links-Random%20tokens-3F6A4F?style=for-the-badge&amp;labelColor=1C1A17" alt="Public links: random tokens" />
</p>

<p>
  <a href="#-quick-start">Quick start</a> ·
  <a href="#-demo-accounts">Demo accounts</a> ·
  <a href="#-roles--access">Roles</a> ·
  <a href="#-pages--routes">Routes</a> ·
  <a href="#-bahasa--ui-ponsel">Language &amp; mobile UI</a> ·
  <a href="#-pembayaran-pengiriman--promo">Payments, shipping &amp; promos</a> ·
  <a href="#-ulasan-pembeli">Reviews</a> ·
  <a href="#-crafted-features">Crafted features</a> ·
  <a href="#-order-flow">Order flow</a> ·
  <a href="#-admin-dashboard">Admin dashboard</a> ·
  <a href="#-backend-api">API</a> ·
  <a href="#-design-palette">Design palette</a> ·
  <a href="#-security--prototype-limits">Security</a>
</p>

</div>

> [!WARNING]
> **Demo prototype, not a production store.** Accounts, catalog and orders are stored in the server database and processed according to role, but **every payment method (QRIS, virtual accounts, e-wallets, card, COD), the shipping calculator, tracking numbers and Email/WhatsApp messages are simulated** — no real transactions, card details, couriers, emails or physical goods are involved.

> [!NOTE]
> **The storefront is bilingual.** Indonesian is the default; the **ID / EN** switch in the header (desktop) and footer persists the choice in `localStorage` (`kana:lang`) and translates navigation, catalog, checkout, account, Admin dashboard, server-generated messages and dynamic strings. This README, code identifiers, API fields and database keys are in English. Order statuses are stored as English keys (`processing`, `packed`, `shipped`, `completed`, `cancelled`) and rendered as *Diproses / Dikemas / Dikirim / Selesai / Dibatalkan* in Indonesian or *Processing / Packed / Shipped / Completed / Cancelled* in English.

## 🚀 Quick start

Requires **Node.js 24+** (for the built-in `node:sqlite` module) and npm.

```bash
npm install
npm run dev       # API on http://127.0.0.1:3001 + Vite on http://localhost:5173 (proxies /api)
```

Build and serve the production bundle from a single server:

```bash
npm run build     # outputs to dist/
npm start         # Express serves the API + dist at http://127.0.0.1:3001
```

> [!IMPORTANT]
> **Static hosting won't work.** Auth, catalog and orders live in the Node server, so GitHub Pages cannot host this app. Run `npm start` on a Node 24+ host (Render, Railway, Fly.io, a VPS…) behind HTTPS, with `KANA_COOKIE_SECURE=1` and `KANA_HSTS=1`.

Other scripts:

```bash
npm test          # 21 backend integration tests (node --test) on a temporary database
npm run preview   # preview the build with Vite at http://localhost:4173 (proxies /api to 3001)
npm run dev:api   # backend only (node --watch)
npm run dev:web   # frontend only
```

Environment variables (optional):

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3001` | Express server port |
| `HOST` | `127.0.0.1` | Server bind address |
| `KANA_DB_PATH` | `data/kana.sqlite` | SQLite file path (created and seeded automatically on first run) |
| `KANA_COOKIE_SECURE` | off | Set to `1` to add the `Secure` attribute to the session cookie (required behind HTTPS in production) |
| `KANA_HSTS` | off | Set to `1` to enable the HSTS header |

`data/` holds the database and is git-ignored (see `.gitignore`). Deleting `data/kana.sqlite` resets all accounts, catalog and orders to their initial state.

## 👥 Demo accounts

Sample accounts are seeded into the database by the server. Use the **“Masuk”** button on the home page or open `#/masuk`, then pick a demo account card (email and password are filled in automatically):

| Role | Name | Email | Password | Access |
| --- | --- | --- | --- | --- |
| **Admin** | Admin KANA | `admin@kana.id` | `admin123` | Admin dashboard (`#/admin`): manage the catalog **and** process/cancel every user's orders |
| **User** | Rani Kusuma | `rani@kana.id` | `user123` | Full shopping: bag, wishlist, checkout, notifications, restock/price watches, size profile & saved address, product passports, gift wishlist link, and tracking/cancelling their own orders |

Self-registration at `#/daftar` always creates an account with the **User** role (the server ignores any `role` sent by the client), enforces case-insensitive unique email, and signs the new account in immediately.

## 🎭 Roles & access

| Capability | Guest | User | Admin |
| --- | :---: | :---: | :---: |
| Browse home, catalog, products, search, journal | ✅ | ✅ | ✅ |
| Open public pages `#/paspor/:kode`, `#/hadiah/:token`, `#/lacak/:token` | ✅ | ✅ | ✅ |
| Add to bag / wishlist, choose color + size, checkout with promo, courier & local payment | ❌ (sent to sign in) | ✅ | ❌ (prompt with **Dasbor Admin** action) |
| Open `#/akun` | ❌ → sign-in page | ✅ (orders, passports, size profile, gift wishlist, simulated Email/WhatsApp outbox) | ✅ (admin info panel + dashboard link) |
| In-app bell: order, payment, restock, price & passport notifications | ❌ | ✅ | — (Admin actions notify the buyer) |
| Write / edit / delete own product review (1 per product, up to 3 photos) | ❌ | ✅ | ❌ |
| Watch for restock / price drops, save size profile & address | ❌ | ✅ | ❌ |
| View own orders, tracking number, share a public tracking link, cancel while **Diproses** | ❌ | ✅ | — |
| Open `#/admin`, manage the catalog (with watcher counts), confirm payments, add resi & view **Laporan** | ❌ | ❌ → access-denied page | ✅ |
| View all orders, change status, confirm payment, cancel | ❌ | ❌ | ✅ |

- **Guest** can browse the catalog, product pages, size guides, reviews and journal. Add-to-bag, wishlist and buy buttons show a sign-in notice; after signing in, visitors return to the page they came from (`?next=...`, safe internal paths only). A guest who opens a public gift link can press **Beli untuk Dia** and is guided through sign-in; the product is added to their bag automatically afterwards.
- **Admin** sees a **Dasbor Admin** button in the header. Trying to shop from the storefront (wishlist heart, gated add-to-bag, quick view or product-page wishlist/watch) shows a toast with the exact copy *“Akun Admin hanya mengelola katalog. Masuk sebagai user untuk berbelanja.”* and an action button **Dasbor Admin** that opens `#/admin`. The product page also shows an *Mode Admin* note and a **Buka Dasbor Admin** button instead of add-to-bag.
- **User** opening `#/admin` sees an **Access denied** page explaining the roles (including that order processing is Admin-only) and a **“Keluar & masuk dengan akun admin”** button.
- Signed-in users who open `#/masuk` or `#/daftar` are redirected automatically according to role (Admin → `#/admin`, User → `#/` or `?next=`).
- **Notifications are in-app**, and every buyer-facing Email/WhatsApp message is **simulated**: the header bell opens a drawer listing order, payment, restock/price and passport events, while `GET /api/outbox` feeds the **Email & WhatsApp (simulasi)** section at `#/akun` with full message copies (subject + body in Indonesian and English). Nothing is ever sent to an email, WhatsApp or SMS provider; recipients are stored masked (e.g. `0812••••7890`) for WhatsApp.

All role rules are enforced **on the server** (`requireRole`) — the interface only reflects the result. Guests calling a protected endpoint receive `401`; the wrong role receives `403`.

## 🧭 Pages & routes

Routing is hash-based (`#/...`), so every page is a SPA served by Express from `dist/`.

| Route | Content |
| --- | --- |
| `#/` | Home: hero, marquee, categories, bestseller tabs, Nocturne, philosophy, testimonials, journal, newsletter |
| `#/shop` | 16-product catalog with search and advanced filters — category (`?category=watches\|bags\|eyewear\|jewelry`), price range (`?price=under-1500\|1500-2500\|2500-3500\|over-3500`), color family (`?color=gold\|silver\|brown\|black\|neutral\|green\|blue`), material (`?material=kulit\|suede\|stainless\|titanium\|perak\|emas\|asetat\|kanvas`), availability (`?stock=in\|low\|out`), sort (`?sort=featured\|newest\|price-asc\|price-desc\|rating\|popular\|discount`) and `?q=`; active filters show as removable chips |
| `#/product/:slug` | Product page: gallery, color options, **size variants** (watch strap, ring, bracelet, necklace — skipped for bags/eyewear), **Panduan ukuran** modal, **Cek Muat** fit card, quantity, restock/price watch, wishlist heart, specs, care, shipping, **buyer reviews with photos**, **Rekomendasi untuk Anda** (related products) and the **Baru Dilihat** strip |
| `#/journal` | Journal: featured article, archive of 6 articles, CTA |
| `#/masuk`, `#/daftar` | Sign-in and registration pages (demo accounts, server validation, show/hide password, `?next=` return path) |
| `#/akun` | User account: profile, order status, payment code, **resi** & timeline, **Email & WhatsApp (simulasi)** outbox, **Paspor Produk**, **Profil Ukuran & alamat tersimpan**, **Wishlist Hadiah**; `?bagian=pesanan\|paspor\|ukuran\|hadiah` deep-links to a section (Admin sees an info panel) |
| `#/paspor/:kode` | Public Paspor Produk verification — warranty status, product, color, purchase date, specs & care; no personal data |
| `#/hadiah/:token` | Public read-only Wishlist Hadiah; guests see **Beli untuk Dia** → sign in → product is added to their bag automatically |
| `#/lacak/:token` | Public order tracking — order number, status, courier name/service/ETA, tracking number (resi), payment status, estimates and timeline; **no** address, contact, items, prices or payment method |
| `#/admin` | Admin dashboard, **Katalog Produk** tab, with restock/price watcher badges per row |
| `#/admin?tab=pesanan` | Admin dashboard, **Pesanan Masuk** tab: summary, filters/search, detail modal, payment confirmation, status processing and tracking number |
| `#/admin?tab=laporan` | Admin dashboard, **Laporan** tab: sales report for 7 / 14 / 30 days (revenue, discounts, stock health, status mix, daily chart, promo usage, payment methods) |

Any other route renders a friendly 404 page. Missing, revoked or rotated public tokens render a themed error state with actions back to the store.

## 🌐 Bahasa & UI ponsel

### Bilingual Indonesian ⇄ English

- **Indonesian is the default; English is one tap away.** The **ID / EN** segmented switch (`.lang-switch`) lives in the header on desktop/tablet and in the footer (including on phones, where the header switch is hidden at ≤ 480 px). The choice is saved as `kana:lang` in `localStorage`, restored on reload, and reflected in `<html lang>`.
- Every screen is translated live without a reload: home, catalog & advanced filters, product pages, size guides & fit guidance, cart/wishlist drawers, checkout (labels, payment steps, courier ETAs, promo errors, success screen), account & order statuses, notifications, Admin dashboard, product form, order modal and **Laporan**. Dates and numbers use `Intl.DateTimeFormat` with `id-ID` or `en-US`.
- Translation lives in `src/context/I18nContext.jsx`: a phrase-keyed dictionary (`t('teks Indonesia', { vars })`) with 1,300+ English entries, interpolation for `{count}` / `{name}`-style variables, plus `EN_PATTERNS` and `translateDynamic()` for server-composed strings (order status notes, promo errors, payment labels, shipping labels/ETA, product categories, size recommendations). Server responses that carry dynamic text (outbox messages, review summaries) ship both languages where applicable; the outbox stores `subject`/`body` and `subjectEn`/`bodyEn`.
- Data that is already bilingual by design: payment method labels/descriptions/step guides, courier names, shipping services and zone ETAs, promo descriptions, color and material facet labels, size options & guides, review UI.

### iOS-app-like mobile layout (no burger menu)

- **≤ 900 px** the storefront switches to an app-like shell: a **fixed bottom tab bar** with safe-area padding, a **blurred sticky header**, bottom sheets/drawers, segmented controls, grouped lists and **44 px touch targets**. The hamburger button is removed at these widths; desktop keeps the full horizontal navigation.
- Tab bar per role (icon + label, active tint, live badges):
  - **Guest** — Beranda · Belanja · Cari · Masuk
  - **User** — Beranda · Belanja · Cari · Tas (opens the bag drawer, item badge) · Akun
  - **Admin** — Beranda · Belanja · Cari · Dasbor Admin · Notifikasi (opens the notification drawer, unread badge)
- Tapping **Cari** or **Tas** opens the existing focus-trapped overlays instead of navigating away; **Dasbor Admin** links straight to `#/admin` and works on every Admin tab (`#/admin`, `#/admin?tab=pesanan`, `#/admin?tab=laporan`).
- Styles live in `src/styles/ios.css` (imported by `src/styles.css`); reduced-motion, focus states and `env(safe-area-inset-*)` are respected. Verified from 320 px to 1440 px with no horizontal overflow.

## 💳 Pembayaran, pengiriman & promo

> Semua metode pembayaran, nomor Virtual Account, kode e-wallet, QRIS, ongkir, resi dan pesan Email/WhatsApp adalah **simulasi**. Tidak ada uang, kurir, atau pesan nyata yang terlibat.

### Payment methods (local, simulated)

| Group | IDs | What the buyer sees (simulated) | `paymentStatus` after checkout |
| --- | --- | --- | --- |
| Virtual Account | `bca`, `mandiri`, `bni`, `bri` | Bank-specific 12-digit Virtual Account number (BCA `8808…`, Mandiri `8950…`, BNI `8810…`, BRI `8890…`) + transfer steps | `pending` |
| QRIS | `qris` | QR code generated in the browser from an EMVCo/QRIS TLV payload with CRC16 for the total incl. shipping | `pending` |
| E-wallet | `gopay`, `ovo`, `dana` | Billing code (`GPY-…`, `OVO-…`, `DAN-…`) + app steps | `pending` |
| Card | `card` | Credit/debit card instructions (no card form, no card data stored) | `pending` |
| COD | `cod` | Cash-on-delivery instructions; available only while the **final total (after discounts) ≤ Rp5.000.000** | `cod` |

- Codes are generated by `generatePaymentCode` only for Virtual Accounts (12 digits) and e-wallets (`PREFIX-6digits`); QRIS, card and COD carry no payment code.
- The server re-validates the method on `POST /api/orders`; an ineligible COD order returns `422 COD_UNAVAILABLE` (`field: 'paymentId'`).
- **Admin payment confirmation:** in the order detail modal, Admin marks non-COD orders as paid (button **Konfirmasi Lunas** / **Batalkan Lunas**) via `PATCH /api/admin/orders/:id/payment { paid }`. COD orders, unchanged states and paying a cancelled order return `409`. Confirming adds an order event (*Pembayaran {metode} dikonfirmasi lunas (simulasi).*), an in-app notification, and simulated Email + WhatsApp messages to the buyer's outbox. Reverting adds *Status pembayaran dikembalikan ke menunggu pembayaran.*

### Shipping calculator (simulated)

- **Couriers:** JNE (rate ×1, resi prefix `JNE`), J&T Express (×0.95, `JP`), SiCepat (×1.05, `005`), AnterAja (×0.92, `11`).
- **Zones by province:** Jabodetabek (DKI Jakarta, Banten, Jawa Barat), Jawa & Bali, Sumatera & Kalimantan, Sulawesi, Maluku, NT & Papua. Every province in the checkout list maps to one zone.
- **Services:** Reguler (free when the item subtotal is ≥ Rp1.500.000), Ekspres, and Prioritas Jabodetabek (Jabodetabek only — other provinces receive `422 SHIPPING_UNAVAILABLE`).
- **Weight:** each product's weight comes from its *Berat* spec row (g/kg) or a category default (fallback 400 g). Billable weight = `ceil(grams / 1000)` kg (minimum 1 kg); cost = `firstKg + (kg − 1) × nextKg` from the service×zone rate table, × courier multiplier, rounded to Rp100. ETA text per service × zone is localized (ID/EN).
- Shipping is recalculated on the server inside the order transaction; client-side previews are display-only. Changing province, courier or service updates the options and promo evaluation live in checkout.

### Promo codes

| Code | Type | Rule | Valid until |
| --- | --- | --- | --- |
| `KANA10` | 10% off | max discount Rp300.000, min. spend Rp500.000 | 2027-12-31 (23:59 WIB) |
| `HEMAT50` | Rp50.000 off | min. spend Rp750.000 | 2027-12-31 |
| `MERDEKA17` | 17% off | max discount Rp170.000, min. spend Rp1.000.000 | 2027-12-31 |
| `GRATISONGKIR` | Free shipping | makes any service free for the order; rejected if shipping is already Rp0 | 2027-12-31 |

- One code per order; codes are case-insensitive and whitespace-trimmed. Percent discounts round to Rp100. The server re-evaluates the code against the recomputed subtotal and shipping; failures return `422 PROMO_INVALID` (`field: 'promoCode'`) with bilingual messages (`error` / `errorEn`).
- `GRATISONGKIR` sets `shippingDiscount`; other codes set `discount`. Both are stored on the order and shown in the account/admin summaries. COD eligibility uses the final total after discounts.

### Size variants & guides

- **Watches** pick a strap length (16 / 18 / 20 cm, default 18 cm or the profile-based recommendation); **jewelry** picks US ring sizes, bracelet length (16 / 18 / 20 cm) or necklace length (40 / 45 / 50 cm) depending on the product; **bags and eyewear** carry no size. Invalid sizes are rejected with `422 INVALID_SIZE` (`productId`); sizes on non-size categories are cleared server-side.
- The **Panduan ukuran** modal (`SizeGuideModal`) shows measuring steps, conversion tables and tips for watches, rings, bracelets and necklaces in the active language. With a saved size profile, the PDP highlights the recommended size and reason.
- Cart lines are keyed by `productId + color + size`, so two sizes of the same product stay separate; stock is still checked per product across variants.

## ⭐ Ulasan pembeli

- **Product page reviews:** rating summary (average from the catalog score + written reviews, 1–5 star distribution, verified count, photo count) and review cards with author name, stars, title, body, color/size, date, buyer photos and a **Pembelian terverifikasi** badge when the reviewer has a non-cancelled order containing that product.
- **Writing a review (signed-in `user` only):** 1–5 star rating (required), title (≤ 80 chars), body (10–1,200 chars), optional color/size, and up to **3 real photos** (JPEG/PNG/WebP data URLs, each ≤ 450 KB, total ≤ 950 KB, validated server-side by `sanitizeReviewPhotos`). One review per product per user — submitting again edits it (`201` when created, `200` when updated). Authors can delete their own review.
- **Server integrity:** `POST /api/reviews` derives the author from the session; clients cannot set the verified flag. Product `rating` and `reviews` counts are recalculated from the saved base stats (`product_review_stats`) plus written reviews, so deleting a review restores the original catalog score. Guests and Admins can read reviews but cannot post (`401` / `403`).
- **Recommendations:** the PDP also renders **Rekomendasi untuk Anda** — up to 4 other active products, same category first and then the rest of the catalog.

## ✨ Crafted features

Five rare-but-useful features and three everyday extras, built end-to-end (SQLite + Express + React + hand-written CSS) without adding an external service or dependency. **Everything stays inside KANA** — notifications are in-app, and every Email/WhatsApp copy is stored in a local simulated outbox; no data is sent to email, WhatsApp or SMS providers.

<p>
  <img src="https://img.shields.io/badge/Lonceng-Notifikasi%20%2B%20Daftar%20Tunggu%20%2B%20Pantau%20Harga-B0613C?style=for-the-badge&amp;labelColor=1C1A17" alt="Lonceng notifikasi, daftar tunggu, pantau harga" />
  <img src="https://img.shields.io/badge/Paspor%20Produk-KNA--W%7CB%7CE%7CJ--XXXX--XXXX-3F6A4F?style=for-the-badge&amp;labelColor=1C1A17" alt="Paspor Produk" />
  <img src="https://img.shields.io/badge/Wishlist%20Hadiah-Tautan%20read--only-BB8A48?style=for-the-badge&amp;labelColor=1C1A17" alt="Wishlist Hadiah" />
  <img src="https://img.shields.io/badge/Lacak%20Pesanan-Token%20acak-1C1A17?style=for-the-badge&amp;labelColor=B0613C" alt="Link lacak pesanan publik" />
  <img src="https://img.shields.io/badge/Profil%20Ukuran-Cek%20Muat-8F4828?style=for-the-badge&amp;labelColor=1C1A17" alt="Profil ukuran dan Cek Muat" />
</p>

| Feature | Where to try it | What makes it useful |
| --- | --- | --- |
| **1 · Lonceng notifikasi + daftar tunggu & pantau harga** | Header bell → drawer · product page watch button · Admin catalog rows | One unread badge and a focus-trapped drawer collect every event that matters: Admin order-status changes, cancellations, restock, price drops and passports. Watches are one tap from a sold-out or available product; Admin sees how many people are waiting. |
| **2 · Paspor Produk** | Order success → `#/akun?bagian=paspor` → *Lihat paspor* → `#/paspor/:kode` | Every purchased unit gets its own random warranty passport with care notes and specs. It is publicly verifiable without exposing buyer data, and cancelling an order voids its passports instead of deleting the history. |
| **3 · Wishlist Hadiah** | `#/akun?bagian=hadiah` → *Aktifkan Wishlist Hadiah* → copy link → open `#/hadiah/:token` as a guest | Turns the local wishlist into a read-only gift page anyone can open. A guest pressing **Beli untuk Dia** signs in, returns to the gift page and gets the product added to their bag automatically. Tokens can be rotated or disabled at any time. |
| **4 · Link lacak pesanan publik** | `#/akun?bagian=pesanan` → *Bagikan Status Pesanan* → `#/lacak/:token` | Buyers can share delivery progress with family or a gift recipient while the public page reveals only the order number, status, courier/ETA and timeline — never address, email, items, prices or payment method. |
| **5 · Profil Ukuran + “Cek Muat”** | `#/akun?bagian=ukuran` · product *Panduan Ukuran* · Bag → *Cek Muat* | Saves wrist, ring and face measurements once, then turns product size guides into a personalized fit verdict and lets shoppers check whether a watch, bracelet, ring or eyewear suits them or the device they are measuring with (4 presets in the bag). |
| **Extra · Alamat tersimpan** | Checkout → *Simpan alamat ini* · `#/akun?bagian=ukuran` | The last delivery address is stored server-side after an order, prefills the next checkout, and can be removed from the account with one click. |
| **Extra · Baru Dilihat** | Product page, below the fold | A compact “recently viewed” strip keeps browsing going without storing anything on the server — scoped per user/guest in `localStorage`. |
| **Extra · Copy dengan fallback** | Every share box (gift & tracking links) | One-tap copy with a clipboard fallback and announced feedback for browsers that restrict the Clipboard API. |

### How each one behaves

- **Notifications (bell & drawer).** The bell sits in the header with a numeric unread badge (`.count-badge--alert`). Opening it refetches `/api/notifications`; the drawer shows skeleton, error + retry, empty state, “Tandai semua dibaca”, per-item links (deep-linking to `#/akun?bagian=paspor`, the product page, etc.) and `Escape`/backdrop close with focus return. Notifications are also polled every 30 seconds while the tab is visible.
- **Events that create notifications:** Admin confirms a payment as paid (bilingual Email/WhatsApp copies are queued in the outbox at the same time), changes an order's status (including the Admin's optional note and the tracking number when shipped) or cancels it; the buyer cancels their own order; a passport is issued or voided; a watched sold-out product goes from stock `0` to available; a watched product's price drops below the watched price. Restoring a deleted product, inserting a product or resetting the catalog run the same stock/price transition checks, so any matching users still watching that product receive the alert too.
- **Simulated Email & WhatsApp outbox.** `message_outbox` stores every order-related message the buyer would receive in a real store — order received, payment confirmed, packed, shipped with resi, completed or cancelled — as two channels (**Email** to the buyer's address and **WhatsApp** to a masked phone number such as `0812••••7890`). The buyer reads them at `#/akun` → **Email & WhatsApp (simulasi)**; each card is labelled *Simulasi*, expands to the full subject/body, and switches between Indonesian and English (`subject`/`body` vs `subjectEn`/`bodyEn`) with the language toggle. `GET /api/outbox` returns `{ messages, simulated: true }` and never sends anything.
- **Stock watch is one-shot.** “Beri Tahu Saya Saat Tersedia” (sold out) creates a `stock` watch; the first restock notification removes it, so nobody is pinged twice. “Pantau Harga” (available) stores the current price as the target. When the price drops below that target, the notification is sent **and the target moves to the new price** so the user is only notified on another drop. Admin product rows show `N tunggu restock` and `N pantau harga` badges.
- **Paspor Produk.** Codes follow `KNA-<W|B|E|J>-XXXX-XXXX` (watch, bag, eyewear, jewelry) from a 32-symbol alphabet without ambiguous characters, and are issued **per purchased unit** inside the checkout transaction (e.g., qty 2 → 2 passports). Each passport stores product snapshot, color, purchase date, warranty (from the product's stated guarantee, defaulting to 24 months — 12 for eyewear), care notes and specs. `#/paspor/:kode` is public and read-only; cancelling an order marks its passports `void` (shown as *Dinonaktifkan* with the reason) and Admin cancellations mention how many passports were deactivated. Passports are also searchable via `GET /api/passports/:code`.
- **Wishlist Hadiah.** `GET/PUT /api/gift-wishlist` stores the owner's snapshot (`enabled`, 24-character base64url token, display name, note, active product IDs). `GET /api/gift-wishlists/:token` is public read-only and exposes only the display name, note and active products — never the owner's email. *Buat Tautan Baru* rotates the token (old link immediately 404), *Nonaktifkan* turns the link off; both ask for inline confirmation. The guest CTA links to `#/masuk?next=<encoded gift page + ?beli=productId>`; after sign-in the item is added to the bag, the cart drawer opens, and `beli` is stripped from the URL. If an owner opens the account in another browser (empty local wishlist), the panel still shows the products saved on the server-side link instead of “0 produk”, and *Perbarui Daftar* never overwrites them with an empty list by accident.
- **Public order tracking.** `PUT /api/orders/:id/share { enabled, regenerate }` is owner-only. `GET /api/track/:token` returns only `orderNumber`, `status`, `statusLabel`, `estimatedDelivery`, `courier { label, eta }`, `courierName`, `trackingNumber`, `paymentStatus`, `createdAt`, `updatedAt` and `timeline [{ status, label, note, createdAt }]` — never customer name/email/phone/address, items, prices, payment method or account ID. User order payloads include `share: { enabled, token }`; Admin payloads omit it. Rotating or disabling invalidates the previous token.
- **Profil Ukuran + Cek Muat.** `PUT /api/profile/sizes` validates `wristCm` 12–24, `ringSize` 4–14 (US) and `faceWidthMm` 110–180; invalid values return `422 { errors }` and are displayed inline with `aria-invalid`. Product pages replace the generic size guide with a fit card for watches, bracelets, rings, bags and eyewear (green `ok` / amber `warn` guidance rows); with no profile saved, the card shows a generic size guide and a link to fill it in. The bag's *Cek Muat* panel tests four device presets (phone 6.1″, phone 6.7″, tablet 11″, laptop 13″) against the bag's dimensions and shows whether the device fits.
- **Simulation labels stay put.** Every payment method (QRIS, Virtual Account, e-wallet, card, COD), the shipping calculator, tracking numbers and Email/WhatsApp copies are clearly labelled simulated, and order statuses keep their existing flow (see below). Public pages render inside the same editorial layout and adapt down to 320 px.

## 📦 Order flow

<p align="center">
  <img src="https://img.shields.io/badge/Diproses-processing-8F4828?style=for-the-badge" alt="Diproses (processing)" />
  →
  <img src="https://img.shields.io/badge/Dikemas-packed-77531E?style=for-the-badge" alt="Dikemas (packed)" />
  →
  <img src="https://img.shields.io/badge/Dikirim-shipped-2F537A?style=for-the-badge" alt="Dikirim (shipped)" />
  →
  <img src="https://img.shields.io/badge/Selesai-completed-3F6A4F?style=for-the-badge" alt="Selesai (completed)" />
  &nbsp;·&nbsp;
  <img src="https://img.shields.io/badge/Dibatalkan-cancelled-A33A27?style=for-the-badge" alt="Dibatalkan (cancelled)" />
</p>

Statuses are stored as English keys in the database and displayed with Indonesian labels:

| Key | Label | Can transition to | By |
| --- | --- | --- | --- |
| `processing` | Diproses | `packed`, `cancelled` | Admin (`packed` / `cancelled`), User (`cancelled`) |
| `packed` | Dikemas | `shipped`, `cancelled` | Admin |
| `shipped` | Dikirim | `completed` | Admin |
| `completed` | Selesai | — (terminal) | — |
| `cancelled` | Dibatalkan | — (terminal) | — |

1. **Checkout (User).** When **Buat Pesanan** is pressed, the browser only sends `customer`, `shippingId`, `courier`, `paymentId`, `promoCode`, `isGift`, `giftNote`, and `items: [{ productId, color, size, qty }]`. The server loads each product's price, name, category, weight and image from the database, validates the address, items, sizes, courier/service/zone, promo code, payment method and COD eligibility, then **recomputes** subtotal, weight-based shipping, promo discount, shipping discount and total inside a `BEGIN IMMEDIATE` transaction. Stock is checked per product (across all colors/sizes) and decremented atomically; if stock is insufficient, the whole transaction rolls back and the client receives `409 INSUFFICIENT_STOCK`. Other failures return `422` with a code: `PROMO_INVALID` (`field: 'promoCode'`), `SHIPPING_UNAVAILABLE`, `COD_UNAVAILABLE` (`field: 'paymentId'`) or `INVALID_SIZE` (`productId`).
2. **Recorded as Diproses.** The server generates the order number `KN-YYMMDD-XXXXXX`, stores item snapshots (including color & size), courier, shipping zone, package weight, promo/discount, `paymentStatus` (`pending`, or `cod` for cash on delivery), a simulated payment code for Virtual Accounts (12 digits) and e-wallets (`PREFIX-6digits`), estimated delivery and the first timeline event (`order_events`), then returns the complete order. In the same transaction, **one Paspor Produk is issued per purchased unit** (random `KNA-…` code, warranty, care notes and specs), an in-app notification is created for the buyer, and simulated **Email + WhatsApp** copies of the order confirmation are queued in `message_outbox`. The success screen shows the order number, payment code/QRIS instructions, discount, shipping, and issued passports; the bell shows the unread count, the bag is cleared and the catalog is refreshed.
3. **Payment confirmation (Admin, simulated).** In the order detail modal, Admin can mark a non-COD order as paid or revert it (see [Payment methods](#pembayaran-pengiriman--promo)). Confirming records the payment event, sets `paidAt`, notifies the buyer in-app and queues simulated Email + WhatsApp payment confirmations; COD orders are paid to the courier and cannot be toggled (`409`).
4. **Processing & resi (Admin).** In the **Pesanan Masuk** tab, Admin sees every order from every user, including the ordering account, address, items, totals, payment status and timeline. Admin advances the status (quick button on the card or inside the detail modal) with an **optional status note** (max. 240 characters; empty = default note), or cancels the order while it is still **Diproses / Dikemas**. Moving to **Dikirim** automatically generates a simulated tracking number (`JNE`/`JP`/`005`/`11` courier prefix + 11 digits) unless Admin enters a custom resi, which is normalised (uppercase, whitespace removed, `^[A-Z0-9-]{6,30}$`, else `422`). The resi appears in the timeline note (*Pesanan telah diserahkan ke kurir. Nomor resi: X.*), on the buyer's order card, in notifications and in simulated Email/WhatsApp messages, and persists through **Selesai**. Every Admin status change creates an in-app notification and outbox copies for the buyer.
5. **Cancellation, stock & passports.** Cancellation by either Admin or User restores stock for every item in the same transaction, records a cancellation event and **voids every active Paspor Produk from that order** (kept in the collection as *Dinonaktifkan* with the reason). The buyer gets an in-app notification; Admin cancellations include how many passports were deactivated. A User can only cancel their own order while it is still **Diproses**; once Admin has packed it, the server rejects the request with `409` and the UI re-syncs the data.
6. **Timeline & sharing.** Every status change records the actor (`Admin KANA` / `Pembeli`), name, note and timestamp. The User sees the same timeline at `#/akun`, can enable/rotate/disable a redacted public tracking link (`#/lacak/:token`) per order, and can reload the page without losing data, since everything comes from the server.

Payments are **never** processed: payment status is only flipped by an Admin within the simulation (or set to `cod` at checkout), there is no payment gateway or bank integration, and no real money moves. Shipping, tracking numbers and Email/WhatsApp messages remain explicitly simulated.

## 🧰 Admin dashboard

Three tabs with shareable URLs (plus the admin-only prompt **“Akun Admin hanya mengelola katalog. Masuk sebagai user untuk berbelanja.”** with its **Dasbor Admin** action when an Admin tries to shop):

### Product catalog tab (`#/admin`)

- **Catalog summary**: total products, live (active), drafts, and the number needing attention (out of stock or low stock ≤ 5 units).
- **Product list**: search by name/category/label/tagline/slug, filter by category & live status, newest-first ordering, row highlight after changes, **Reset filter** button. Each row also carries **watcher badges** (`N tunggu restock` and `N pantau harga`) from `watchers: { stock, price }`, so Admin can see demand for sold-out or price-watched products at a glance.
- **Add & edit products** in a single modal with 5 sections: basic information (name, category, label, sale price, compare-at price, stock, **Aktif/Draft** status, featured), product story, 1–4 color options, images from the category library, and 1–8 spec rows.
- **Server validation** is returned per field (`422` with an `errors` object), shown inline, auto-focuses the first invalid field, sets `aria-invalid` / `aria-describedby`, and includes a Rupiah format preview. The save button shows a busy state and is disabled while the request is in flight.
- **Slug & ID** are generated server-side from the product name (unique). **Draft** products never appear in the storefront, search or product URLs; active products go live immediately.
- **Delete with confirmation** + an **Urungkan** (Undo) notification (restore endpoint). **Kembalikan katalog awal** restores the 16 sample products; order history is untouched because orders keep their own item snapshots.
- **Notifications triggered from the catalog**: saving a sold-out product from `0` to available notifies everyone waiting for restock (and clears their one-shot watch); lowering the price below a watcher's target notifies them and updates the target to the new price. Restoring a deleted product or resetting the catalog runs the same stock/price checks against previous state, so existing watchers are not missed.
- **Unsaved-changes guard**: closing a dirty modal offers **Lanjut mengedit** (keep editing) or **Buang perubahan** (discard changes).

### Incoming orders tab (`#/admin?tab=pesanan`)

- **Order summary**: total, Diproses (highlighted when present), in transit (Dikemas + Dikirim), and Selesai (including the cancelled count).
- **Search & filters**: search order number, customer name/email/account, city/province, product, courier, or payment method; quick status chips (Semua, Diproses, Dikemas, Dikirim, Selesai, Dibatalkan) kept in sync with the dropdown.
- **Order cards**: number + creation time, status badge, payment status, customer details, item summary (max. 3 + more count), total, and a quick button for the next forward status (**Kemas Pesanan → Tandai Dikirim → Tandai Selesai**).
- **Order detail modal**: customer & shipping data, payment info (marked as simulated) with method, status, payment code and **Konfirmasi Lunas / Batalkan Lunas** for non-COD orders, courier/service/ETA, **Nomor resi** (shown once shipped), gift flag, estimated delivery, full item list with color/size, subtotal/promo discount/shipping/shipping discount/total breakdown, full status timeline with notes and actor, status note field, automatic resi field when marking shipped, forward button, and **Batalkan Pesanan** with its own confirmation dialog. Busy states disable the actions; `409` responses (e.g. COD payment toggle, already-paid) are shown inline.
- **Loading states**: loading indicator, error message with **Coba Lagi / Muat Ulang** (Try again / Reload), empty states, and a message when filters match nothing. `404` / `409` errors trigger a list reload so the screen never lags behind the server.

### Sales report tab (`#/admin?tab=laporan`)

- **Range switcher**: 7 / 14 / 30 days (invalid values fall back to 14); **Muat Ulang Laporan** refreshes the data and shows a confirmation toast. Data comes from `GET /api/admin/reports?days=…` (Admin only).
- **KPI cards**: revenue excluding cancelled orders (valid orders, units, AOV), awaiting payment (count of non-COD orders not yet paid), total promo discount (uses, free-shipping redemptions), stock health (active products, low/out counts, inventory value), cancelled orders (count/value excluded), and unique buyers.
- **Daily revenue chart** built in plain HTML/CSS bars with localized day labels, followed by **Status pesanan** breakdown, **Metode favorit pembeli** (orders + revenue per payment method), **Kode promo terpakai** (uses + total discount per code), and **Perlu restock** (low/out products, most urgent first).
- **Bilingual**: every heading, KPI, chart label and footnote has an English translation; the report reloads in place when the language is switched. No customer PII (names, emails, phones, addresses) is present in the report payload.

## 🛒 Shopping features (User)

- **Catalog & advanced filters**: 16 products with instant search, category, price range, **color family** (with swatches), **material**, **availability** (in stock / low stock ≤ 5 / out of stock) and 7 sort modes (featured, newest, price low→high, price high→low, rating, most reviewed, biggest discount). Active filters appear as removable chips with a *Hapus semua filter* action; every filter lives in the URL so filtered views are shareable. On phones the filters fold into a sheet toggled from the toolbar.
- **Bag**: drawer with free-shipping progress (Reguler free from Rp1.500.000), lines keyed by product + color + size, quantity stepper (capped by stock, max. 5 per variant), remove with *Undo*, subtotal, checkout, and a **Cek Muat** panel that tests 4 device presets (phone 6.1″, phone 6.7″, tablet 11″, laptop 13″) against bag dimensions (labels/hints localized).
- **Wishlist**: save from cards or the product page, move to bag or remove from the wishlist drawer. Guests and Admins are gated with role-specific notices. The account's **Wishlist Hadiah** section shares it as a public link (see above).
- **Live search & quick view**: search overlay with instant results and popular suggestions; quick-view modal with color options, size, quantity and a link to the product page.
- **Product page**: gallery, color swatches, **size variants** with stock-aware options, recommended size from the saved profile, **Panduan ukuran** modal (tables, how-to, tips), *Panduan Ukuran* fit card / **Cek Muat** for bags driven by the saved size profile, restock/price watch, wishlist heart, latest **buyer reviews with real photos**, **Rekomendasi untuk Anda**, and a **Baru Dilihat** strip.
- **Checkout (2 steps + confirmation)**: step 1 fills shipping details (prefilled from the account and the **saved address** when present, *Simpan alamat ini* checkbox), chooses province → zone, courier (**JNE, J&T Express, SiCepat, AnterAja**) and service (**Reguler, Ekspres, Prioritas Jabodetabek**) with live weight-based cost & localized ETA per option, plus the gift option. Step 2 offers the promo code field (apply/remove, inline feedback, live discount in summary), payment method groups (Virtual Account BCA/Mandiri/BNI/BRI, QRIS, GoPay/OVO/DANA, Card, COD with the Rp5.000.000 cap shown and disabled when exceeded), payment-code / QRIS preview, and a full order summary (subtotal, promo discount, shipping, shipping discount, total). Client + server validation returns address errors to the shipping step and focuses the field; `PROMO_INVALID`, `COD_UNAVAILABLE`, `SHIPPING_UNAVAILABLE` and `INVALID_SIZE` messages are shown inline in the active language. The confirmation screen shows the order number, payment method/code, totals, shipping and issued passports. **Buat Pesanan** shows a busy state and disables navigation while the request is in flight.
- **Local payments (simulated)**: when **QRIS** is selected, the panel shows a QR code generated entirely in the browser from a dynamic EMVCo/QRIS TLV payload with CRC16-CCITT for the total including shipping, with a demo merchant & NMID — never sent to the backend and not connected to any acquirer. Virtual Accounts show a simulated 12-digit account number, e-wallets a billing code, and each method lists its own steps. COD is restricted to totals up to Rp5.000.000. See [Payments, shipping & promos](#pembayaran-pengiriman--promo).
- **Account & history**: account tabs **Pesanan**, **Paspor Produk**, **Profil Ukuran**, **Wishlist Hadiah** (deep-linkable via `#/akun?bagian=…`) plus the **Email & WhatsApp (simulasi)** outbox; order cards with colored status badges (Diproses, Dikemas, Dikirim, Selesai, Dibatalkan), payment status (*Menunggu pembayaran*, *Lunas*, *COD*), payment code, shipping cost/discount, promo, **nomor resi** once shipped, delivery estimate, event timeline, **Batalkan Pesanan** button (only while Diproses; the dialog explains that stock is restored and that order's passports are voided), **Bagikan Status Pesanan** share box (enable, copy, rotate, disable), loading/error/empty states; passport collection with active/voided cards; size profile with inline validation and saved address with **Hapus Alamat**; gift wishlist editor with rotate/disable confirmations and copyable link; outbox messages expandable, marked *Simulasi*, switching language live.
- **Notifications, watches & recent views**: the header bell carries an unread count and opens the focus-trapped notification drawer (order, payment, restock, price and passport events, dates localized); product pages and quick view offer *Beri Tahu Saya Saat Tersedia* (sold out) or *Pantau Harga* (available); **Baru Dilihat** on product pages lists recently viewed items scoped per user/guest.
- **Content modals**: journal articles and info pages (FAQ, shipping & returns, care, contact, about, sustainability, privacy, terms & conditions).

## 🔌 Backend API

All API responses use `Cache-Control: no-store` and JSON. Errors have the shape `{ error, errors?, code? }` with an appropriate HTTP status.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | public | Server status |
| `POST` | `/api/auth/login` | public | Sign in (`email`, `password`); limited to 8 failed attempts / 10 min per email+IP |
| `POST` | `/api/auth/register` | public | Register (`name`, `email`, `phone?`, `password`, `confirmPassword`); always role `user`; limited to 20 / 10 min per IP |
| `POST` | `/api/auth/logout` | public | Delete the server session & cookie |
| `GET` | `/api/auth/me` | public | Active session profile or `null` |
| `GET` | `/api/products` | public | Active products (storefront) with rating/review counts; `?scope=all` for Admin, including drafts and `watchers: { stock, price }` per product |
| `POST` | `/api/admin/products` | Admin | Create product (`201`); may notify watchers on a stock transition |
| `PUT` | `/api/admin/products/:id` | Admin | Update product; restock `0 → available` and price drops notify watchers and return updated `watchers` |
| `DELETE` | `/api/admin/products/:id` | Admin | Delete product (returns the deleted product for Undo) |
| `POST` | `/api/admin/products/restore` | Admin | Restore a deleted product (runs the same watcher checks) |
| `POST` | `/api/admin/catalog/reset` | Admin | Reset the catalog to the 16 sample products (runs watcher checks against the previous catalog) |
| `GET` | `/api/products/:id/reviews` | public | Product reviews + rating summary (`average`, `count`, `written`, `distribution`, `verifiedCount`, `withPhotos`) and, for signed-in users, `canReview`, `hasPurchased`, `reviewedProductIds` |
| `POST` | `/api/reviews` | User | Create (`201`) or update (`200`) the account's single review for a product: `{ productId, rating 1–5, title?, body ≥10 chars, color?, size?, photos? }`; up to 3 image data URLs (jpeg/png/webp, ≤450 KB each, ≤950 KB total); re-derives verified badge and product rating |
| `DELETE` | `/api/reviews/:productId` | User | Delete the account's own review; recalculates the product rating |
| `POST` | `/api/orders` | User | Create an order (`201`); validates size/courier/promo/payment/COD, recomputes weight-based shipping, discounts and totals, decrements stock, issues passports + payment code, and queues simulated Email/WhatsApp copies |
| `GET` | `/api/orders` | User | List the signed-in user's own orders (payment status/code, resi, promo, timeline), each with `share: { enabled, token }` |
| `PUT` | `/api/orders/:id/share` | User (owner) | Enable, rotate (`regenerate: true`) or disable (`enabled: false`) the public tracking link; returns the updated order |
| `POST` | `/api/orders/:id/cancel` | User | Cancel the user's own order while `processing`; restores stock, voids its passports and notifies the buyer |
| `GET` | `/api/outbox` | signed-in | Simulated Email/WhatsApp messages for the account, newest first: `{ messages, simulated: true }`; each message has `subject`/`body` (ID) and `subjectEn`/`bodyEn` (EN) |
| `GET` | `/api/admin/orders` | Admin | All orders (with ordering account, payment info, resi & timeline; no share token) + `summary` |
| `GET` | `/api/admin/orders/:id` | Admin | Detail of a single order (share info omitted) |
| `PATCH` | `/api/admin/orders/:id/status` | Admin | Change status (`{ status, note?, trackingNumber? }`) following the allowed flow; auto-generates a resi when `shipped` without `trackingNumber` (or validates a custom one); notifies the buyer; voids passports on cancellation |
| `PATCH` | `/api/admin/orders/:id/payment` | Admin | Simulated payment confirmation (`{ paid: boolean }`) for non-COD orders; adds a timeline event, in-app notification and (when paid) Email/WhatsApp outbox copies; `409` for COD, unchanged state or paying a cancelled order |
| `GET` | `/api/admin/reports` | Admin | Sales report for `?days=7\|14\|30` (anything else → 14): revenue excluding cancellations, awaiting payment, promo discounts, stock health, cancellations, unique buyers, daily series, status mix, payment methods, promo usage, restock list — no customer PII |
| `GET` | `/api/notifications` | signed-in | Newest 40 in-app notifications (`{ notifications, unread }`) for the account |
| `POST` | `/api/notifications/:id/read` | signed-in | Mark one notification read; returns `{ notification, unread }` |
| `POST` | `/api/notifications/read-all` | signed-in | Mark all of the account's notifications read |
| `GET` | `/api/watches` | User | List the user's `stock` and `price` watches (with target prices) |
| `PUT` | `/api/watches` | User | Add/refresh a watch — `{ productId, kind: 'stock' \| 'price', targetPrice? }`; stock watches only while the product is sold out |
| `DELETE` | `/api/watches` | User | Remove a watch — `{ productId, kind }` in the JSON body (or query params) |
| `GET` | `/api/passports` | User | The user's passport collection, active and voided |
| `GET` | `/api/passports/:code` | public | Public passport verification by normalised `KNA-…` code; no buyer data or order ID |
| `GET` | `/api/profile` | signed-in | `{ sizes, address }` for the current account |
| `PUT` | `/api/profile/sizes` | User | Save `{ wristCm 12–24, ringSize 4–14, faceWidthMm 110–180 }`; invalid input returns `422 { errors }` |
| `PUT` | `/api/profile/address` | User | Save the delivery address (validated like checkout; email is stripped) |
| `DELETE` | `/api/profile/address` | User | Clear the saved delivery address |
| `GET` | `/api/gift-wishlist` | User | Owner's gift settings `{ enabled, token, items, displayName, note, … }` |
| `PUT` | `/api/gift-wishlist` | User | Enable/save/rotate/disable — `{ enabled, items, displayName?, note?, regenerate? }`; items are sanitised to active catalog IDs |
| `GET` | `/api/gift-wishlists/:token` | public | Read-only gift page data: display name, note, active products; no owner identity or email |
| `GET` | `/api/track/:token` | public | Redacted tracking summary: `orderNumber`, `status`, `statusLabel`, `estimatedDelivery`, `courier { label, eta }`, `courierName`, `trackingNumber`, `paymentStatus`, `createdAt`, `updatedAt`, `timeline` — no address, contact, items, prices or payment method |

Example create-order request:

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
  "courier": "jne",
  "paymentId": "qris",
  "promoCode": "KANA10",
  "isGift": false,
  "giftNote": "",
  "items": [{ "productId": "aria-automatic-36", "color": "Gold / Ivory", "size": "18 cm", "qty": 1 }]
}
```

Prices, product names, shipping fees, discounts and totals in the request body (if sent) are ignored. The server recomputes shipping from province, courier, service and package weight, evaluates the promo code, validates sizes and payment/COD eligibility, and returns typed errors such as `PROMO_INVALID`, `COD_UNAVAILABLE`, `SHIPPING_UNAVAILABLE`, `INVALID_SIZE`, `INSUFFICIENT_STOCK`.

## 💾 Storage

**Server — SQLite (`data/kana.sqlite`, created by `server/db.js`):**

| Table | Content |
| --- | --- |
| `users` | Accounts (name, unique email, phone, `admin`/`user` role, scrypt hash, created time) |
| `sessions` | Session token hash, user, created & expiry time (7 days) |
| `products` | ID/slug, product JSON document (normalized via `sanitizeProduct`), created/updated time |
| `orders` | Orders: owner, status, customer & item snapshots, subtotal, shipping/total, promo code/label, `discount`, `shipping_discount`, shipping service + `courier`/`courier_label`, `shipping_zone`, `weight_grams`, `payment_id`/`payment_label`, `payment_status` (`pending`/`paid`/`cod`), `payment_code`, `paid_at`, `tracking_number`, `shipped_at`, `estimated_delivery`, timestamps, `share_token` / `share_enabled` for the public tracking link |
| `order_events` | Timeline: status, note, actor, actor role, timestamp (includes payment confirmation notes) |
| `notifications` | In-app notifications per user: `kind` (`order_status`, `stock_ready`, `price_drop`, `passport`), title, message, link, JSON meta, `read_at`, timestamp |
| `product_reviews` | One row per `(product_id, user_id)`: rating 1–5, title, body, color, size, `photos_json` (data-URL array), `verified`, timestamps |
| `product_review_stats` | Original catalog rating/review count per product, saved once so written reviews can be added/removed without drifting |
| `message_outbox` | Simulated Email/WhatsApp messages per user: `order_id`, `channel` (`email`/`whatsapp`), `template`, recipient (WhatsApp masked), `subject`/`body` and `subject_en`/`body_en`, status, timestamp |
| `product_watches` | One row per `(user_id, product_id, kind)` where `kind` is `stock` or `price`, with `target_price` and created time; stock watches are deleted after the restock alert |
| `user_profiles` | Per-user `sizes_json` (wrist, ring, face width), optional `address_json` (saved delivery address), `updated_at` |
| `gift_wishlists` | Per-user gift link: unique random `token`, `active` flag, display name, note, snapshot `items_json` of product IDs, timestamps |
| `passports` | One row per purchased unit: `code` primary key, order, owner, product snapshot, color, purchase & warranty dates, care, specs JSON, `status` (`active`/`void`), `void_reason` |
| `meta` | Seed markers (e.g. initial catalog already seeded) |

**Browser — `localStorage`:**

| Key | Content |
| --- | --- |
| `kana.cart.v1.<userId>` | Bag contents (User role only) |
| `kana.wishlist.v1.<userId>` | Wishlist (User role only; a snapshot of product IDs is saved to `gift_wishlists` when shared) |
| `kana.recent.v1.<userId or guest>` | Recently viewed product IDs for the *Baru Dilihat* strip (guest scope uses `guest`) |
| `kana:lang` | Interface language (`id` default or `en`), read at boot and when the page reloads |

Legacy keys `kana.users.v1`, `kana.session.v1`, `kana.catalog.v1`, and `kana.orders.v1.<userId>` are no longer used; old data left in a browser can be deleted. Bag and wishlist stay in the browser per account and do not sync across devices; the language choice is per browser. Everything else — notifications, outbox messages, reviews, watches, passports, size profile, saved address, gift link, tracking tokens and order timeline — lives in SQLite and follows the account. An active gift link keeps its saved product snapshot even when the owner opens the account from a browser with an empty local wishlist.

## 🎨 Design palette

The editorial look leans on warm paper, deep ink, terracotta clay and antique gold, with sage and brick reserved for status. The same design tokens drive the storefront, the admin dashboard, and the accents in this README.

<p align="center">
  <img src="docs/palette.svg" alt="KANA colour palette: Terracotta, Clay Deep, Clay Soft, Sand, Gold, Paper, Ink, Sage and Brick" width="100%" />
</p>

| Swatch | Hex | Used for |
| :---: | --- | --- |
| <img src="https://img.shields.io/badge/Terracotta--B0613C?style=for-the-badge&amp;labelColor=1C1A17" alt="Terracotta #B0613C" /> | `#B0613C` | Primary accent, calls to action, focus rings |
| <img src="https://img.shields.io/badge/Clay%20Deep--8F4828?style=for-the-badge&amp;labelColor=1C1A17" alt="Clay Deep #8F4828" /> | `#8F4828` | Hover/pressed accents, *Diproses* text |
| <img src="https://img.shields.io/badge/Clay%20Soft--F0DCD0?style=for-the-badge&amp;labelColor=1C1A17" alt="Clay Soft #F0DCD0" /> | `#F0DCD0` | Soft accent surfaces, *Diproses* badge background |
| <img src="https://img.shields.io/badge/Sand--E3CFB2?style=for-the-badge&amp;labelColor=1C1A17" alt="Sand #E3CFB2" /> | `#E3CFB2` | Borders, dividers, warm highlights |
| <img src="https://img.shields.io/badge/Gold--BB8A48?style=for-the-badge&amp;labelColor=1C1A17" alt="Gold #BB8A48" /> | `#BB8A48` | Premium details, ratings, *Dikemas* accents |
| <img src="https://img.shields.io/badge/Paper--F3EEE5?style=for-the-badge&amp;labelColor=1C1A17" alt="Paper #F3EEE5" /> | `#F3EEE5` | Page background |
| <img src="https://img.shields.io/badge/Ink--1C1A17?style=for-the-badge&amp;labelColor=1C1A17" alt="Ink #1C1A17" /> | `#1C1A17` | Primary text, dark sections, toasts |
| <img src="https://img.shields.io/badge/Sage--3F6A4F?style=for-the-badge&amp;labelColor=1C1A17" alt="Sage #3F6A4F" /> | `#3F6A4F` | Success, *Selesai* status, free-shipping progress |
| <img src="https://img.shields.io/badge/Brick--A33A27?style=for-the-badge&amp;labelColor=1C1A17" alt="Brick #A33A27" /> | `#A33A27` | Danger, *Dibatalkan* status, destructive actions |

Status badges layer on top of these tokens: **Diproses** uses clay soft / clay deep, **Dikemas** `#77531E` on `#F3E7D4`, **Dikirim** slate blue `#2F537A` on `#E2E9F0`, **Selesai** sage on `#E2EBE1`, and **Dibatalkan** brick on `#F4E1DC`.

## 🔐 Security & prototype limits

- **Passwords** are hashed with `scrypt` + a random per-account salt (64 bytes) and verified with `timingSafeEqual`. Length 8–72 characters, must contain letters and numbers. Responses never include the hash.
- **Sessions** use a 32-byte random token; only its SHA-256 hash is stored in the database. The `kana_session` cookie is `HttpOnly`, `SameSite=Lax`, `Path=/`, with a 7-day lifetime; `Secure` is enabled via `KANA_COOKIE_SECURE=1` when using HTTPS. Logout deletes the session row and cookie. No tokens live in JavaScript/`localStorage`, so they cannot be stolen through storage-reading XSS (still keep a strict CSP).
- **Authorization & data integrity** are enforced server-side: `helmet` with a strict CSP (`default-src 'self'`, `frame-ancestors 'none'`, no inline scripts; `font-src` also allows `data:` because Vite inlines `@fontsource` fonts at build time), a 256 KB JSON body limit, login/registration rate limiting, input validation & sanitization, role taken from the session (not the body), plus price/total recomputation and atomic stock transactions.
- **Public share links are random and read-only.** Gift and tracking tokens are 24-character base64url strings from 18 random bytes; passport codes are `KNA-<category>-XXXX-XXXX` from a 32-symbol unambiguous alphabet. Public endpoints (`/api/passports/:code`, `/api/gift-wishlists/:token`, `/api/track/:token`) return only their minimal read-only projections — never email, phone, address, order items, prices, payment method, owner identity or the order share token in Admin payloads. Tracking exposes only order number, status/label, estimate, courier label/name/service/ETA, tracking number (resi), payment status, timestamps and the status timeline (default notes are system text; Admin-entered notes appear there, so Admins should not type customer PII into notes). Rotated/disabled gift and tracking links immediately return `404`. Watches, passports, gift settings, size profile, saved address and posting/deleting reviews are restricted to the `user` role (guests `401`, Admin `403`); the simulated outbox is readable by its signed-in owner; reading reviews is public. Admin-only routes (`/api/admin/*`) return `403` for users and `401` for guests.
- **Input hardening for commerce & reviews.** Promo codes, sizes, couriers/services, payment methods, COD limits and shipping totals are re-validated server-side inside the order transaction (client previews are display-only). Review photos must be strict `data:image/(jpeg|png|webp);base64,…` strings (no SVG/HTML), max 3 photos, ≤ 450 KB each and ≤ 950 KB total; the author comes from the session and the *verified purchase* flag is derived from non-cancelled orders. Review text is stored plain and rendered as text (no HTML injection). Tracking numbers accept only `[A-Z0-9-]{6,30}`.
- **No outbound messaging.** In-app notifications are rows fetched by the signed-in owner, and Email/WhatsApp messages are **simulated** rows in `message_outbox` (WhatsApp recipients are masked). Nothing is sent by email, WhatsApp or SMS, and no third-party notification, payment or shipping service is called.
- **Remaining limits (not production-ready):** no HTTPS/TLS, email verification, password reset, 2FA, session rotation, admin audit log, real payment gateway, real shipping carrier integration, or real Email/WhatsApp delivery. SQLite + in-memory rate limiting only fit a single process / single instance. The demo passwords (`admin123`, `user123`) are public — do not use real personal data.
- **Clearly simulated:** QRIS codes are generated locally in the browser and are not official/acquirer QRIS; Virtual Account numbers, e-wallet billing codes, payment confirmation, COD collection, courier rates/ETAs, tracking numbers (resi) and Email/WhatsApp messages are all generated for the demo. Payments are not processed, shipping does not happen (the public tracking timeline is status text, not courier data), and delivery estimates are informational only. All products, prices, reviews, addresses and contacts are fictional.

## ♿ Accessibility & responsiveness

- Skip link, focus trap in every dialog — bottom sheets/drawers (cart, wishlist, search, notifications, size guide, quick view), checkout, and Admin product/order modals (initial focus on the first control or close button, Tab cycling inside) — Escape/backdrop close, focus return to the trigger, and `prefers-reduced-motion` support.
- ARIA attributes across the new UI: `aria-expanded` on the bell and menu toggles, `aria-pressed` on the ID/EN language buttons, size options and watch toggles, `aria-current="page"` on the active bottom-nav tab, `role="tablist"` / `"tab"` / `"tabpanel"` on the Admin tabs and Laporan range switcher, `role="dialog"` + `aria-modal="true"` on the size guide and sheets, `aria-invalid` / `aria-describedby` on profile, checkout, review and Admin form fields, `role="status"` / `aria-live` for toasts, unread counts, stock/busy states and copy feedback, and `role="alertdialog"` for inline confirmations.
- Loading/error states are announced via `aria-live` / `role="alert"`; busy buttons use `aria-busy` and `disabled`; icon-only header/bottom-nav controls keep accessible labels (with item counts); decorative icons are `aria-hidden`.
- Share boxes offer a clipboard **Salin** button with a fallback for restricted browsers and announce success or an actionable error; invalid/inactive public tokens show a themed error card with recovery links instead of a dead end.
- **Responsive 320–1440 px**: on phones/tablets (≤ 900 px) the burger menu is gone and the iOS-style bottom tab bar, blurred sticky header, sheets and 44 px touch targets take over; from 901 px the full horizontal navigation returns and the bottom bar is hidden. Catalog filters fold on phones, Admin tabs scroll horizontally and cards stack, checkout steps reset scroll to the top, and review photos size to the viewport. Every page checked at 320, 390, 768, 1440 px has no horizontal overflow.
- **Verified in a real browser (Chromium via Playwright, 2026-12-30):** 23 scenario checks passed with zero console errors, page errors, failed requests or external requests — guest/user/Admin mobile flows (bottom nav tabs, search, cart drawer, PDP size guide, checkout with courier + `KANA10` + COD, review with real photo and *Pembelian terverifikasi* badge, account order, EN account), Admin desktop flow (login, admin shopping prompt toast, order detail, **Konfirmasi Lunas**, **Kemas Pesanan**, **Tandai Dikirim** with auto resi, Laporan in ID & EN, catalog search, EN order cards), buyer view of tracking number + notifications + bilingual simulated outbox, desktop 1440 & tablet 768 layouts, and ID→EN→ID persistence of `kana:lang`.

## 🧪 Testing

```bash
npm test
```

`server/api.test.js` runs **21 integration tests** against the Express app with a temporary SQLite database (all 21 pass in ~5 s):

1. API health, guest access, and public catalog.
2. Demo login, roles, and HttpOnly session cookie.
3. Registration validation, unique email, and forced `user` role.
4. Admin product CRUD including drafts, restore, and catalog reset.
5. Order totals recomputed server-side, stock decrement, and customer validation.
6. Insufficient stock rollback without changing stock or creating an order.
7. User cancellation while `processing` with stock restored.
8. Admin order list/summary, status flow, and cancellation restoring stock.
9. In-app notifications: passport issued, Admin status change, cancellation, mark read / read-all, and account isolation.
10. One-shot restock watches and price-drop watches updating their target price.
11. Paspor Produk: one per unit, unique codes, public verification without personal data, void on cancellation.
12. Size profile and saved delivery address: validation (`422` per field), persistence, and role restrictions.
13. Gift wishlist: activation, token rotation, disable, item sanitisation, and public page privacy.
14. Public order tracking: enable, rotate, disable, redaction of personal/payment data, and Admin payload summary omitting share tokens.
15. **Promo vouchers:** percent/fixed/free-shipping engine, min-spend, expiry, free-shipping rejection when shipping is already Rp0, and server-side validation at checkout (`422 PROMO_INVALID`, `field: 'promoCode'`; discount recomputed from the catalog).
16. **COD:** allowed only up to Rp5.000.000 final total, rejected above (`422 COD_UNAVAILABLE`), stored as `paymentStatus: 'cod'`, and protected from the Admin *paid* toggle (`409`).
17. **Shipping, weight & sizes:** zone lookup from province, courier multipliers, multi-kg package weight from product specs/defaults, Prioritas Jabodetabek rejected outside its zone, free Reguler above Rp1.500.000, and size validation (`INVALID_SIZE`; sizes cleared for bags/eyewear).
18. **Admin payment confirmation & outbox:** pending → paid → revert timeline events, COD/unchanged/cancelled guards, buyer notification, and bilingual Email + WhatsApp outbox copies with masked WhatsApp recipient and `simulated: true`.
19. **Tracking number (resi):** auto-generated `courier prefix + 11 digits` on `shipped`, custom override normalised and validated (`422` when invalid), timeline note and persistence into `completed`.
20. **Buyer reviews:** rating/body validation, data-URL photo rules (type, count, per-photo and total size), verified badge only for non-cancelled purchases, one-review-per-user upsert (`201`/`200`), rating recalculation and restoration after delete, and role restrictions.
21. **Admin reports:** 7/14/30-day ranges (invalid → 14), KPI consistency with recorded orders (excluding cancellations, discount/payment/promo breakdowns, stock health, top products, restock list), Admin-only access, and no customer emails/PII in the report.

For manual QA, run `npm run dev` or `npm run build && npm start`. Browser checks should use a fresh `KANA_DB_PATH` when testing seeded state; payments/QRIS, shipping, tracking numbers and Email/WhatsApp delivery remain simulated throughout.

## 📁 Project structure

```
index.html
vite.config.js            # proxies /api to http://127.0.0.1:3001 (dev & preview)
docs/
  banner.svg              # README hero banner (theme palette)
  palette.svg             # README colour palette strip
server/
  index.js                # server entry (PORT/HOST, graceful shutdown)
  app.js                  # createApp: API routes, validation, transactions, helmet, static dist
  db.js                   # SQLite schema (node:sqlite), migrations, product & demo-account seed, query helpers
  commerce.js             # promo/shipping/payment/COD order helpers, resi, simulated outbox, reviews, reports, bilingual dynamic strings
  features.js             # notifications, watches, passports, size profile/address, gift & tracking helpers
  security.js             # scrypt hashing, session tokens, cookies, parsing
  api.test.js             # node:test integration tests (21)
public/
  favicon.svg
  images/                 # product & editorial photography (local)
src/
  main.jsx                # React entry + I18nProvider + font & stylesheet imports
  App.jsx                 # routes, role guards, overlay orchestration, order data, bottom-nav wiring
  hooks.js                # hash routing, localStorage, focus trap, Escape
  context/
    AuthContext.jsx       # session from /api/auth/*, async login/register/logout, safe redirects
    CatalogContext.jsx    # catalog from /api/products, role-aware async CRUD, related products
    I18nContext.jsx       # ID/EN phrase dictionary (1,300+ keys), EN_PATTERNS, t(), kana:lang persistence
  data/
    products.js           # 4 categories, 16 sample products, image library, FREE_SHIPPING_THRESHOLD
    catalog.js            # product normalization & validation, stock limits
    content.js            # journal, testimonials, provinces, couriers, zones, shipping options, payment methods, info pages
    promos.js             # promo definitions + evaluatePromo() shared by client & server (bilingual errors)
    shipping.js           # calculateShipping(): zone × service × courier × weight, getShippingEta()
    variants.js           # size options per category, size guides (ID/EN), recommendSize(), default sizes
    facets.js             # color families, material facets, productWeightGrams(), cartWeightGrams(), stock state
  lib/
    api.js                # same-origin JSON fetch + ApiError
    userStorage.js        # per-user bag & wishlist in localStorage
    recent.js             # "Baru Dilihat" per user/guest in localStorage
    fit.js                # size profile constants, fit guidance (ID/EN) & warranty labels
    bagFit.js             # "Cek Muat" device presets against bag dimensions (labels ID/EN)
    share.js              # public link builders & clipboard copy with fallback
    orders.js             # status metadata, actions, localized date/time formatting
    utils.js              # IDR/date formatting, discounts
    qris.js               # simulated QRIS payload (EMVCo TLV, CRC16-CCITT) & local QR matrix
  components/             # pages & UI pieces (AuthPages, AccountPage, AccountFeatures, BottomNav,
                          # LanguageToggle, ProductPurchase, ProductReviews, SizeGuideModal,
                          # Shop, AdminPage, AdminProductForm, ConfirmDialog, CopyButton,
                          # FeaturePages, GateScreens, CheckoutModal, NotificationsDrawer,
                          # QrisPayment, Drawers, SearchOverlay, QuickView, etc.)
  styles/
    base.css              # colour tokens, typography, buttons, boot screen
    chrome.css            # header, product cards, purchase, footer
    home.css              # home page
    pages.css             # catalog, product, journal
    overlays.css          # drawers, search, quick view, article & info modals
    overlays-checkout.css
    account.css           # sign-in/registration, role gates, account & order timeline
    admin.css             # admin dashboard (catalog + orders + reports), modals, confirmation dialog
    features.css          # notifications, watches, passports, size profile, gift & public pages
    ios.css               # iOS-like mobile shell: bottom tab bar, blurred header, sheets, 44px targets, safe areas
    responsive.css        # media queries & touch devices
  styles.css              # imports every stylesheet
```

Fonts: Instrument Serif and Manrope Variable (bundled via `@fontsource`, no external requests). Icons: `lucide-react`. QR generator: `qrcode-generator` (runs locally in the browser).

---

<div align="center">
  <sub>KANA — Atelier Aksesori · fictional demo storefront · React 19 · Vite 6 · Express 5 · SQLite</sub>
</div>
