<div align="center">

<img src="docs/banner.svg" alt="KANA — Atelier Aksesori: editorial storefront for a fictional premium accessories house" width="100%" />

<h1>KANA — Atelier Aksesori</h1>

<p><strong>An editorial storefront for a fictional premium accessories house</strong> — watches, leather bags, eyewear and jewelry in small batches.<br />
React 19 + Vite 6 + hand-written CSS on the front, <strong>Express 5 + SQLite (<code>node:sqlite</code>)</strong> on the back: session auth, a server-owned catalog, and orders Admin can actually process.</p>

<p>
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React-19-1C1A17?style=for-the-badge&amp;logo=react&amp;logoColor=61DAFB&amp;labelColor=B0613C" alt="React 19" /></a>
  <a href="https://vite.dev"><img src="https://img.shields.io/badge/Vite-6-1C1A17?style=for-the-badge&amp;logo=vite&amp;logoColor=white&amp;labelColor=BB8A48" alt="Vite 6" /></a>
  <a href="https://expressjs.com"><img src="https://img.shields.io/badge/Express-5-1C1A17?style=for-the-badge&amp;logo=express&amp;logoColor=white&amp;labelColor=3F6A4F" alt="Express 5" /></a>
  <a href="https://nodejs.org/api/sqlite.html"><img src="https://img.shields.io/badge/SQLite-node%3Asqlite-1C1A17?style=for-the-badge&amp;logo=sqlite&amp;logoColor=white&amp;labelColor=B0613C" alt="SQLite via node:sqlite" /></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/Node.js-24%2B-3F6A4F?style=for-the-badge&amp;logo=nodedotjs&amp;logoColor=white&amp;labelColor=1C1A17" alt="Node.js 24+" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Status-Demo%20prototype-BB8A48?style=for-the-badge&amp;labelColor=1C1A17" alt="Status: demo prototype" />
  <img src="https://img.shields.io/badge/Payments-QRIS%20simulation-B0613C?style=for-the-badge&amp;labelColor=1C1A17" alt="Payments: QRIS simulation" />
  <img src="https://img.shields.io/badge/Shipping-Simulated-3F6A4F?style=for-the-badge&amp;labelColor=1C1A17" alt="Shipping: simulated" />
</p>

<p>
  <img src="https://img.shields.io/badge/Notifications-in--app%20only-B0613C?style=for-the-badge&amp;labelColor=1C1A17" alt="Notifications: in-app only" />
  <img src="https://img.shields.io/badge/Features-5%20crafted%20%2B%203%20extras-BB8A48?style=for-the-badge&amp;labelColor=1C1A17" alt="Features: 5 crafted + 3 extras" />
  <img src="https://img.shields.io/badge/Public%20links-Random%20tokens-3F6A4F?style=for-the-badge&amp;labelColor=1C1A17" alt="Public links: random tokens" />
</p>

<p>
  <a href="#-quick-start">Quick start</a> ·
  <a href="#-demo-accounts">Demo accounts</a> ·
  <a href="#-roles--access">Roles</a> ·
  <a href="#-pages--routes">Routes</a> ·
  <a href="#-crafted-features">Crafted features</a> ·
  <a href="#-order-flow">Order flow</a> ·
  <a href="#-admin-dashboard">Admin dashboard</a> ·
  <a href="#-backend-api">API</a> ·
  <a href="#-design-palette">Design palette</a> ·
  <a href="#-security--prototype-limits">Security</a>
</p>

</div>

> [!WARNING]
> **Demo prototype, not a production store.** Accounts, catalog and orders are stored in the server database and processed according to role, but **payments (including QRIS) and shipping are still simulated** — no real transactions, card details or physical goods are involved.

> [!NOTE]
> The storefront interface copy is in Indonesian, while this README, code identifiers, API fields and database keys are in English. Order statuses are stored as English keys (`processing`, `packed`, `shipped`, `completed`, `cancelled`) and rendered with Indonesian labels (*Diproses*, *Dikemas*, *Dikirim*, *Selesai*, *Dibatalkan*).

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
npm test          # 14 backend integration tests (node --test) on a temporary database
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
| Add to bag, wishlist, checkout | ❌ (sent to sign in) | ✅ | ❌ (sent to dashboard) |
| Open `#/akun` | ❌ → sign-in page | ✅ (orders, passports, size profile, gift wishlist) | ✅ (admin info panel + dashboard link) |
| In-app bell: order, restock, price & passport notifications | ❌ | ✅ | — (Admin actions notify the buyer) |
| Watch for restock / price drops, save size profile & address | ❌ | ✅ | ❌ |
| View own orders, share a public tracking link, cancel while **Diproses** | ❌ | ✅ | — |
| Open `#/admin` & manage the catalog (with watcher counts) | ❌ | ❌ → access-denied page | ✅ |
| View all orders & change their status | ❌ | ❌ | ✅ |

- **Guest** can browse the catalog. Add-to-bag, wishlist and buy buttons show a sign-in notice; after signing in, visitors return to the page they came from (`?next=...`, safe internal paths only). A guest who opens a public gift link can press **Beli untuk Dia** and is guided through sign-in; the product is added to their bag automatically afterwards.
- **Admin** sees a **Dasbor Admin** button in the header. When trying to shop from the storefront, a notice appears: *“Akun Admin hanya mengelola katalog. Masuk sebagai user untuk berbelanja.”* with a **Dasbor Admin** button.
- **User** opening `#/admin` sees an **Access denied** page explaining the roles (including that order processing is Admin-only) and a **“Keluar & masuk dengan akun admin”** button.
- Signed-in users who open `#/masuk` or `#/daftar` are redirected automatically according to role (Admin → `#/admin`, User → `#/` or `?next=`).
- **All notifications are in-app** — a bell in the header opens a drawer listing order updates, restock/price alerts and passport events. No email, WhatsApp or SMS is ever sent.

All role rules are enforced **on the server** (`requireRole`) — the interface only reflects the result. Guests calling a protected endpoint receive `401`; the wrong role receives `403`.

## 🧭 Pages & routes

Routing is hash-based (`#/...`), so every page is a SPA served by Express from `dist/`.

| Route | Content |
| --- | --- |
| `#/` | Home: hero, marquee, categories, bestseller tabs, Nocturne, philosophy, testimonials, journal, newsletter |
| `#/shop` | 16-product catalog with category filter, price range, search and sorting (`?category=`, `?price=`, `?q=`, `?sort=`) |
| `#/product/:slug` | Product page: gallery, color options, quantity, **Cek Muat** fit card under *Panduan Ukuran*, restock/price watch button, wishlist heart, specs, care, shipping, **Baru Dilihat** strip and related products |
| `#/journal` | Journal: featured article, archive of 6 articles, CTA |
| `#/masuk`, `#/daftar` | Sign-in and registration pages (demo accounts, server validation, show/hide password, `?next=` return path) |
| `#/akun` | User account: profile, order status & timeline, **Paspor Produk**, **Profil Ukuran & alamat tersimpan**, **Wishlist Hadiah**; `?bagian=pesanan\|paspor\|ukuran\|hadiah` deep-links to a section (Admin sees an info panel) |
| `#/paspor/:kode` | Public Paspor Produk verification — warranty status, product, color, purchase date, specs & care; no personal data |
| `#/hadiah/:token` | Public read-only Wishlist Hadiah; guests see **Beli untuk Dia** → sign in → product is added to their bag automatically |
| `#/lacak/:token` | Public order tracking — order number, status, courier, estimates and timeline only; no address, contact, items, prices or payment method |
| `#/admin` | Admin dashboard, **Katalog Produk** tab, with restock/price watcher badges per row |
| `#/admin?tab=pesanan` | Admin dashboard, **Pesanan Masuk** tab: summary, filters/search, detail modal, and status processing |

Any other route renders a friendly 404 page. Missing, revoked or rotated public tokens render a themed error state with actions back to the store.

## ✨ Crafted features

Five rare-but-useful features and three everyday extras, built end-to-end (SQLite + Express + React + hand-written CSS) without adding an external service or dependency. **Everything stays inside KANA** — notifications are in-app only and no data is sent to email/WhatsApp providers.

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
- **Events that create notifications:** Admin changes an order's status (including the Admin's optional note) or cancels it; the buyer cancels their own order; a passport is issued or voided; a watched sold-out product goes from stock `0` to available; a watched product's price drops below the watched price. Restoring a deleted product, inserting a product or resetting the catalog run the same stock/price transition checks, so any matching users still watching that product receive the alert too.
- **Stock watch is one-shot.** “Beri Tahu Saya Saat Tersedia” (sold out) creates a `stock` watch; the first restock notification removes it, so nobody is pinged twice. “Pantau Harga” (available) stores the current price as the target. When the price drops below that target, the notification is sent **and the target moves to the new price** so the user is only notified on another drop. Admin product rows show `N tunggu restock` and `N pantau harga` badges.
- **Paspor Produk.** Codes follow `KNA-<W|B|E|J>-XXXX-XXXX` (watch, bag, eyewear, jewelry) from a 32-symbol alphabet without ambiguous characters, and are issued **per purchased unit** inside the checkout transaction (e.g., qty 2 → 2 passports). Each passport stores product snapshot, color, purchase date, warranty (from the product's stated guarantee, defaulting to 24 months — 12 for eyewear), care notes and specs. `#/paspor/:kode` is public and read-only; cancelling an order marks its passports `void` (shown as *Dinonaktifkan* with the reason) and Admin cancellations mention how many passports were deactivated. Passports are also searchable via `GET /api/passports/:code`.
- **Wishlist Hadiah.** `GET/PUT /api/gift-wishlist` stores the owner's snapshot (`enabled`, 24-character base64url token, display name, note, active product IDs). `GET /api/gift-wishlists/:token` is public read-only and exposes only the display name, note and active products — never the owner's email. *Buat Tautan Baru* rotates the token (old link immediately 404), *Nonaktifkan* turns the link off; both ask for inline confirmation. The guest CTA links to `#/masuk?next=<encoded gift page + ?beli=productId>`; after sign-in the item is added to the bag, the cart drawer opens, and `beli` is stripped from the URL. If an owner opens the account in another browser (empty local wishlist), the panel still shows the products saved on the server-side link instead of “0 produk”, and *Perbarui Daftar* never overwrites them with an empty list by accident.
- **Public order tracking.** `PUT /api/orders/:id/share { enabled, regenerate }` is owner-only. `GET /api/track/:token` returns only `orderNumber`, `status`, `statusLabel`, `estimatedDelivery`, `courier { label, eta }`, `createdAt`, `updatedAt` and `timeline [{ status, label, note, createdAt }]`. User order payloads include `share: { enabled, token }`; Admin payloads omit it. Rotating or disabling invalidates the previous token.
- **Profil Ukuran + Cek Muat.** `PUT /api/profile/sizes` validates `wristCm` 12–24, `ringSize` 4–14 (US) and `faceWidthMm` 110–180; invalid values return `422 { errors }` and are displayed inline with `aria-invalid`. Product pages replace the generic size guide with a fit card for watches, bracelets, rings, bags and eyewear (green `ok` / amber `warn` guidance rows); with no profile saved, the card shows a generic size guide and a link to fill it in. The bag's *Cek Muat* panel tests four device presets (phone 6.1″, phone 6.7″, tablet 11″, laptop 13″) against the bag's dimensions and shows whether the device fits.
- **Simulation labels stay put.** Even with these additions, QRIS/card payments and shipping are clearly labeled simulated, and order statuses keep their existing flow (see below). Public pages render inside the same editorial layout and adapt down to 320 px.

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

1. **Checkout (User).** When **Buat Pesanan** is pressed, the browser only sends `customer`, `shippingId`, `paymentId`, `isGift`, `giftNote`, and `items: [{ productId, color, qty }]`. The server loads each product's price, name, category and image from the database, validates address and items, then **recomputes** subtotal, shipping (free above Rp1,500,000) and total inside a `BEGIN IMMEDIATE` transaction. Stock is checked per product (across all colors) and decremented atomically; if stock is insufficient, the whole transaction rolls back and the client receives `409 INSUFFICIENT_STOCK`.
2. **Recorded as Diproses.** The server generates the order number `KN-YYMMDD-XXXXXX`, stores item snapshots, estimated delivery and the first timeline event (`order_events`), then returns the complete order. In the same transaction, **one Paspor Produk is issued per purchased unit** (random `KNA-…` code, warranty, care notes and specs) and an in-app notification is created for the buyer. The success screen mentions the issued passports, the bell shows the unread count, the bag is cleared and the catalog is refreshed.
3. **Processing (Admin).** In the **Pesanan Masuk** tab, Admin sees every order from every user, including the ordering account, address, items, total and timeline. Admin can advance the status (quick button on the card or inside the detail modal) with an **optional status note** (max. 240 characters; empty = default note), or cancel the order while it is still **Diproses / Dikemas**. Every Admin status change creates an in-app notification for the buyer with the new status and note.
4. **Cancellation, stock & passports.** Cancellation by either Admin or User restores stock for every item in the same transaction, records a cancellation event and **voids every active Paspor Produk from that order** (kept in the collection as *Dinonaktifkan* with the reason). The buyer gets an in-app notification; Admin cancellations include how many passports were deactivated. A User can only cancel their own order while it is still **Diproses**; once Admin has packed it, the server rejects the request with `409` and the UI re-syncs the data.
5. **Timeline & sharing.** Every status change records the actor (`Admin KANA` / `Pembeli`), name, note and timestamp. The User sees the same timeline at `#/akun`, can enable/rotate/disable a redacted public tracking link (`#/lacak/:token`) per order, and can reload the page without losing data, since everything comes from the server.

Payments are **never** processed: payment status is not part of the flow, and there is no payment gateway integration. Payment method labels and shipping (including the tracking URL) remain explicitly simulated.

## 🧰 Admin dashboard

Two tabs with shareable URLs:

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
- **Order cards**: number + creation time, status badge, customer details, item summary (max. 3 + more count), total, and a quick button for the next forward status (**Kemas Pesanan → Tandai Dikirim → Tandai Selesai**).
- **Order detail modal**: customer & shipping data, payment info (marked as simulated) and estimated delivery, full item list, subtotal/shipping/total breakdown, full status timeline, status note field, forward button, and **Batalkan Pesanan** with its own confirmation dialog.
- **Loading states**: loading indicator, error message with **Coba Lagi / Muat Ulang** (Try again / Reload), empty states, and a message when filters match nothing. `404` / `409` errors trigger a list reload so the screen never lags behind the server.

## 🛒 Shopping features (User)

- **Bag**: drawer with free-shipping progress, quantity stepper (capped by stock, max. 5 per variant), remove with *Undo*, subtotal, checkout, and a **Cek Muat** panel that tests 4 device presets (phone 6.1″, phone 6.7″, tablet 11″, laptop 13″) against bag dimensions.
- **Wishlist**: save from cards or the product page, move to bag or remove from the wishlist drawer. The account's **Wishlist Hadiah** section shares it as a public link (see above).
- **Live search & quick view**: search overlay with instant results; quick-view modal with color options, quantity and a link to the product page.
- **Product page guides**: *Panduan Ukuran* turns into a **Cek Muat** fit card driven by the saved size profile (or a generic guide when empty), sold-out/available products offer the appropriate restock or price watch button, and a **Baru Dilihat** strip lists recently viewed products.
- **3-step checkout**: shipping details prefilled from the account — and from the **saved address** when one exists — with a *Simpan alamat ini* checkbox (saved after the order is recorded; a saving failure never blocks the flow), client + server validation (server address errors return to the shipping step and get focused), courier choice (Reguler / Ekspres / Prioritas Jabodetabek), gift option, payment method (BCA Virtual Account, QRIS, credit/debit card), order summary, and a confirmation screen built from the order returned by the server (number, estimated delivery, total, issued passports). The **Buat Pesanan** button shows a busy state and disables navigation while the request is in flight.
- **QRIS (simulated, browser-only)**: when **QRIS** is selected, the panel shows a QR code generated entirely in the browser from a dynamic EMVCo/QRIS TLV payload with CRC16-CCITT, for the total including shipping, with a demo merchant & NMID. The code is not connected to GoPay, any bank, acquirer or payment provider and cannot be used for real transactions. The backend never sees or validates the QR code; it only stores `paymentId: 'qris'` as a label.
- **Account & history**: account tabs **Pesanan**, **Paspor Produk**, **Profil Ukuran**, **Wishlist Hadiah** (deep-linkable via `#/akun?bagian=…`); order cards with colored status badges (Diproses, Dikemas, Dikirim, Selesai, Dibatalkan), shipping/payment/delivery-estimate info, event timeline, **Batalkan Pesanan** button (only while Diproses; the dialog explains that stock is restored and that order's passports are voided), **Bagikan Status Pesanan** share box (enable, copy, rotate, disable), loading/error/empty states; passport collection with active/voided cards; size profile with inline validation and saved address with **Hapus Alamat**; gift wishlist editor with rotate/disable confirmations and copyable link.
- **Notifications, watches & recent views**: the header bell carries an unread count and opens the focus-trapped notification drawer; product pages and quick view offer *Beri Tahu Saya Saat Tersedia* (sold out) or *Pantau Harga* (available); **Baru Dilihat** on product pages lists recently viewed items scoped per user/guest.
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
| `GET` | `/api/products` | public | Active products (storefront); `?scope=all` for Admin, including drafts and `watchers: { stock, price }` per product |
| `POST` | `/api/admin/products` | Admin | Create product (`201`); may notify watchers on a stock transition |
| `PUT` | `/api/admin/products/:id` | Admin | Update product; restock `0 → available` and price drops notify watchers and return updated `watchers` |
| `DELETE` | `/api/admin/products/:id` | Admin | Delete product (returns the deleted product for Undo) |
| `POST` | `/api/admin/products/restore` | Admin | Restore a deleted product (runs the same watcher checks) |
| `POST` | `/api/admin/catalog/reset` | Admin | Reset the catalog to the 16 sample products (runs watcher checks against the previous catalog) |
| `POST` | `/api/orders` | User | Create an order (`201`); totals, prices, stock and order number are computed server-side; issues one passport per unit and a buyer notification |
| `GET` | `/api/orders` | User | List the signed-in user's own orders, each with `share: { enabled, token }` |
| `PUT` | `/api/orders/:id/share` | User (owner) | Enable, rotate (`regenerate: true`) or disable (`enabled: false`) the public tracking link; returns the updated order |
| `POST` | `/api/orders/:id/cancel` | User | Cancel the user's own order while `processing`; restores stock, voids its passports and notifies the buyer |
| `GET` | `/api/admin/orders` | Admin | All orders (with ordering account & timeline; no share token) + `summary` |
| `GET` | `/api/admin/orders/:id` | Admin | Detail of a single order (share info omitted) |
| `PATCH` | `/api/admin/orders/:id/status` | Admin | Change status (`{ status, note? }`) following the allowed flow; notifies the buyer and voids passports on cancellation |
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
| `GET` | `/api/track/:token` | public | Redacted tracking summary: `orderNumber`, `status`, `statusLabel`, `estimatedDelivery`, `courier { label, eta }`, `createdAt`, `updatedAt`, `timeline` — no address, contact, items, prices or payment method |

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
  "paymentId": "qris",
  "isGift": false,
  "giftNote": "",
  "items": [{ "productId": "aria-automatic-36", "color": "Gold / Ivory", "qty": 1 }]
}
```

Prices, product names, shipping fees and totals in the request body (if sent) are ignored.

## 💾 Storage

**Server — SQLite (`data/kana.sqlite`, created by `server/db.js`):**

| Table | Content |
| --- | --- |
| `users` | Accounts (name, unique email, phone, `admin`/`user` role, scrypt hash, created time) |
| `sessions` | Session token hash, user, created & expiry time (7 days) |
| `products` | ID/slug, product JSON document (normalized via `sanitizeProduct`), created/updated time |
| `orders` | Orders: owner, status, customer & item snapshots, shipping, total, estimate, timestamps, plus `share_token` / `share_enabled` for the public tracking link |
| `order_events` | Timeline: status, note, actor, actor role, timestamp |
| `notifications` | In-app notifications per user: `kind` (`order_status`, `stock_ready`, `price_drop`, `passport`), title, message, link, JSON meta, `read_at`, timestamp |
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

Legacy keys `kana.users.v1`, `kana.session.v1`, `kana.catalog.v1`, and `kana.orders.v1.<userId>` are no longer used; old data left in a browser can be deleted. Bag and wishlist stay in the browser per account and do not sync across devices. Everything else — notifications, watches, passports, size profile, saved address, gift link, tracking tokens and order timeline — lives in SQLite and follows the account. An active gift link keeps its saved product snapshot even when the owner opens the account from a browser with an empty local wishlist.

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
- **Public share links are random and read-only.** Gift and tracking tokens are 24-character base64url strings from 18 random bytes; passport codes are `KNA-<category>-XXXX-XXXX` from a 32-symbol unambiguous alphabet. Public endpoints (`/api/passports/:code`, `/api/gift-wishlists/:token`, `/api/track/:token`) return only their minimal read-only projections — never email, phone, address, order items, prices, payment method, owner identity or the order share token in Admin payloads. Rotated/disabled gift and tracking links immediately return `404`; watches/passports/gift settings/size profile/saved address are restricted to the `user` role (guests `401`, Admin `403`).
- **No outbound messaging.** Notifications are strictly in-app rows fetched by the signed-in owner; nothing is sent by email, WhatsApp or SMS, and no third-party notification service is called.
- **Remaining limits (not production-ready):** no HTTPS/TLS, email verification, password reset, 2FA, session rotation, admin audit log, or real payments. SQLite + in-memory rate limiting only fit a single process / single instance. The demo passwords (`admin123`, `user123`) are public — do not use real personal data.
- **Clearly simulated:** QRIS codes are generated locally in the browser and are not official/acquirer QRIS; payments are not processed; shipping does not actually happen (the public tracking timeline is status text, not courier data); delivery estimates are informational text only. All products, prices, reviews, addresses and contacts are fictional.

## ♿ Accessibility & responsiveness

- Skip link, focus trap in every dialog — including the notification drawer (initial focus on its close button, Tab cycling inside) and order/detail modals — Escape/backdrop close, focus return to the trigger, ARIA attributes (`aria-expanded` on the bell and menu toggles, `aria-invalid` / `aria-describedby` on profile and checkout fields, `aria-live` for unread counts and copy feedback, `role="tablist"` / `"tab"` / `"tabpanel"`, `role="alertdialog"` for inline rotate/disable confirmations), and `prefers-reduced-motion` support.
- Loading/error states are announced via `aria-live` / `role="alert"`; busy buttons use `aria-busy` and `disabled`; icon-only header controls (search, bell, wishlist, bag, account) keep accessible labels; decorative icons are `aria-hidden`.
- Share boxes offer a clipboard **Salin** button with a fallback for restricted browsers and announce success or an actionable error; invalid/inactive public tokens show a themed error card with recovery links instead of a dead end.
- Verified with automated browser checks from 320–1440 px with no horizontal overflow for the guest storefront, logged-in user header (extra bell/wishlist/bag/account icons), account sections, notification drawer, checkout modal, Admin catalog, and all public pages (passport, gift, tracking). Navigation collapses into a drawer, catalog filters fold, the admin dashboard stacks into cards, order tabs & modal adapt to small screens, and each checkout step starts from the top.

## 🧪 Testing

```bash
npm test
```

`server/api.test.js` runs **14 integration tests** against the Express app with a temporary SQLite database:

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

For manual QA, run `npm run dev` or `npm run build && npm start`. Browser checks should use a fresh `KANA_DB_PATH` when testing seeded state; payments/QRIS and shipping remain simulated throughout.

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
  db.js                   # SQLite schema (node:sqlite), product & demo-account seed, query helpers
  features.js             # notifications, watches, passports, size profile/address, gift & tracking helpers
  security.js             # scrypt hashing, session tokens, cookies, parsing
  api.test.js             # node:test integration tests (14)
public/
  favicon.svg
  images/                 # product & editorial photography (local)
src/
  main.jsx                # React entry + font & stylesheet imports
  App.jsx                 # routes, role guards, overlay orchestration, order data
  hooks.js                # hash routing, localStorage, focus trap, Escape
  context/
    AuthContext.jsx       # session from /api/auth/*, async login/register/logout, safe redirects
    CatalogContext.jsx    # catalog from /api/products, role-aware async CRUD
  data/
    products.js           # 4 categories, 16 sample products, image library, shipping options
    catalog.js            # product normalization & validation, stock limits
    content.js            # journal articles, testimonials, shipping, payment, provinces, info pages
  lib/
    api.js                # same-origin JSON fetch + ApiError
    userStorage.js        # per-user bag & wishlist in localStorage
    recent.js             # "Baru Dilihat" per user/guest in localStorage
    fit.js                # size profile constants, fit guidance & warranty labels
    bagFit.js             # "Cek Muat" device presets against bag dimensions
    share.js              # public link builders & clipboard copy with fallback
    orders.js             # status metadata, actions, time formatting
    utils.js              # IDR/date formatting, discounts
    qris.js               # simulated QRIS payload (EMVCo TLV, CRC16-CCITT) & local QR matrix
  components/             # pages & UI pieces (AuthPages, AccountPage, AccountFeatures,
                          # AdminPage, AdminProductForm, ConfirmDialog, CopyButton,
                          # FeaturePages, GateScreens, CheckoutModal, NotificationsDrawer,
                          # QrisPayment, etc.)
  styles/
    base.css              # colour tokens, typography, buttons, boot screen
    chrome.css            # header, product cards, purchase, footer
    home.css              # home page
    pages.css             # catalog, product, journal
    overlays.css          # drawers, search, quick view, article & info modals
    overlays-checkout.css
    account.css           # sign-in/registration, role gates, account & order timeline
    admin.css             # admin dashboard (catalog + orders), modals, confirmation dialog
    features.css          # notifications, watches, passports, size profile, gift & public pages
    responsive.css        # media queries & touch devices
  styles.css              # imports every stylesheet
```

Fonts: Instrument Serif and Manrope Variable (bundled via `@fontsource`, no external requests). Icons: `lucide-react`. QR generator: `qrcode-generator` (runs locally in the browser).

---

<div align="center">
  <sub>KANA — Atelier Aksesori · fictional demo storefront · React 19 · Vite 6 · Express 5 · SQLite</sub>
</div>
