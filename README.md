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
  <a href="#-quick-start">Quick start</a> ·
  <a href="#-demo-accounts">Demo accounts</a> ·
  <a href="#-roles--access">Roles</a> ·
  <a href="#-pages--routes">Routes</a> ·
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
npm test          # 8 backend integration tests (node --test) on a temporary database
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
| **User** | Rani Kusuma | `rani@kana.id` | `user123` | Full shopping: bag, wishlist, checkout, track and cancel their own orders |

Self-registration at `#/daftar` always creates an account with the **User** role (the server ignores any `role` sent by the client), enforces case-insensitive unique email, and signs the new account in immediately.

## 🎭 Roles & access

| Capability | Guest | User | Admin |
| --- | :---: | :---: | :---: |
| Browse home, catalog, products, search, journal | ✅ | ✅ | ✅ |
| Add to bag, wishlist, checkout | ❌ (sent to sign in) | ✅ | ❌ (sent to dashboard) |
| Open `#/akun` | ❌ → sign-in page | ✅ (profile + own orders) | ✅ (admin info panel + dashboard link) |
| View own orders & cancel them while **Diproses** | ❌ | ✅ | — |
| Open `#/admin` & manage the catalog | ❌ → sign-in page | ❌ → access-denied page | ✅ |
| View all orders & change their status | ❌ | ❌ | ✅ |

- **Guest** can browse the catalog. Add-to-bag, wishlist and buy buttons show a sign-in notice; after signing in, visitors return to the page they came from (`?next=...`, safe internal paths only).
- **Admin** sees a **Dasbor Admin** button in the header. When trying to shop from the storefront, a notice appears: *“Akun Admin hanya mengelola katalog. Masuk sebagai user untuk berbelanja.”* with a **Dasbor Admin** button.
- **User** opening `#/admin` sees an **Access denied** page explaining the roles (including that order processing is Admin-only) and a **“Keluar & masuk dengan akun admin”** button.
- Signed-in users who open `#/masuk` or `#/daftar` are redirected automatically according to role (Admin → `#/admin`, User → `#/` or `?next=`).

All role rules are enforced **on the server** (`requireRole`) — the interface only reflects the result. Guests calling a protected endpoint receive `401`; the wrong role receives `403`.

## 🧭 Pages & routes

Routing is hash-based (`#/...`), so every page is a SPA served by Express from `dist/`.

| Route | Content |
| --- | --- |
| `#/` | Home: hero, marquee, categories, bestseller tabs, Nocturne, philosophy, testimonials, journal, newsletter |
| `#/shop` | 16-product catalog with category filter, price range, search and sorting (`?category=`, `?price=`, `?q=`, `?sort=`) |
| `#/product/:slug` | Product page: gallery, color options, quantity, purchase add-ons, specs, care, shipping, related products |
| `#/journal` | Journal: featured article, archive of 6 articles, CTA |
| `#/masuk`, `#/daftar` | Sign-in and registration pages (demo accounts, server validation, show/hide password) |
| `#/akun` | Profile, order status & timeline for the User's own orders (or an info panel for Admin) |
| `#/admin` | Admin dashboard, **Katalog Produk** tab |
| `#/admin?tab=pesanan` | Admin dashboard, **Pesanan Masuk** tab: summary, filters/search, detail modal, and status processing |

Any other route renders a friendly 404 page.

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
2. **Recorded as Diproses.** The server generates the order number `KN-YYMMDD-XXXXXX`, stores item snapshots, estimated delivery and the first timeline event (`order_events`), then returns the complete order. The bag is cleared and the catalog is refreshed.
3. **Processing (Admin).** In the **Pesanan Masuk** tab, Admin sees every order from every user, including the ordering account, address, items, total and timeline. Admin can advance the status (quick button on the card or inside the detail modal) with an **optional status note** (max. 240 characters; empty = default note), or cancel the order while it is still **Diproses / Dikemas**.
4. **Cancellation & stock.** Cancellation by either Admin or User restores stock for every item in the same transaction and records a cancellation event. A User can only cancel their own order while it is still **Diproses**; once Admin has packed it, the server rejects the request with `409` and the UI re-syncs the data.
5. **Timeline.** Every status change records the actor (`Admin KANA` / `Pembeli`), name, note and timestamp. The User sees the same timeline at `#/akun` and can reload the page without losing data, since everything comes from the server.

Payments are **never** processed: payment status is not part of the flow, and there is no payment gateway integration.

## 🧰 Admin dashboard

Two tabs with shareable URLs:

### Product catalog tab (`#/admin`)

- **Catalog summary**: total products, live (active), drafts, and the number needing attention (out of stock or low stock ≤ 5 units).
- **Product list**: search by name/category/label/tagline/slug, filter by category & live status, newest-first ordering, row highlight after changes, **Reset filter** button.
- **Add & edit products** in a single modal with 5 sections: basic information (name, category, label, sale price, compare-at price, stock, **Aktif/Draft** status, featured), product story, 1–4 color options, images from the category library, and 1–8 spec rows.
- **Server validation** is returned per field (`422` with an `errors` object), shown inline, auto-focuses the first invalid field, sets `aria-invalid` / `aria-describedby`, and includes a Rupiah format preview. The save button shows a busy state and is disabled while the request is in flight.
- **Slug & ID** are generated server-side from the product name (unique). **Draft** products never appear in the storefront, search or product URLs; active products go live immediately.
- **Delete with confirmation** + an **Urungkan** (Undo) notification (restore endpoint). **Kembalikan katalog awal** restores the 16 sample products; order history is untouched because orders keep their own item snapshots.
- **Unsaved-changes guard**: closing a dirty modal offers **Lanjut mengedit** (keep editing) or **Buang perubahan** (discard changes).

### Incoming orders tab (`#/admin?tab=pesanan`)

- **Order summary**: total, Diproses (highlighted when present), in transit (Dikemas + Dikirim), and Selesai (including the cancelled count).
- **Search & filters**: search order number, customer name/email/account, city/province, product, courier, or payment method; quick status chips (Semua, Diproses, Dikemas, Dikirim, Selesai, Dibatalkan) kept in sync with the dropdown.
- **Order cards**: number + creation time, status badge, customer details, item summary (max. 3 + more count), total, and a quick button for the next forward status (**Kemas Pesanan → Tandai Dikirim → Tandai Selesai**).
- **Order detail modal**: customer & shipping data, payment info (marked as simulated) and estimated delivery, full item list, subtotal/shipping/total breakdown, full status timeline, status note field, forward button, and **Batalkan Pesanan** with its own confirmation dialog.
- **Loading states**: loading indicator, error message with **Coba Lagi / Muat Ulang** (Try again / Reload), empty states, and a message when filters match nothing. `404` / `409` errors trigger a list reload so the screen never lags behind the server.

## 🛒 Shopping features (User)

- **Bag**: drawer with free-shipping progress, quantity stepper (capped by stock, max. 5 per variant), remove with *Undo*, subtotal, and checkout.
- **Wishlist**: save from cards or the product page, move to bag or remove from the wishlist drawer.
- **Live search & quick view**: search overlay with instant results; quick-view modal with color options, quantity and a link to the product page.
- **3-step checkout**: shipping details prefilled from the account, client + server validation (server address errors return to the shipping step and get focused), courier choice (Reguler / Ekspres / Prioritas Jabodetabek), gift option, payment method (BCA Virtual Account, QRIS, credit/debit card), order summary, and a confirmation screen built from the order returned by the server (number, estimated delivery, total). The **Buat Pesanan** button shows a busy state and disables navigation while the request is in flight.
- **QRIS (simulated, browser-only)**: when **QRIS** is selected, the panel shows a QR code generated entirely in the browser from a dynamic EMVCo/QRIS TLV payload with CRC16-CCITT, for the total including shipping, with a demo merchant & NMID. The code is not connected to GoPay, any bank, acquirer or payment provider and cannot be used for real transactions. The backend never sees or validates the QR code; it only stores `paymentId: 'qris'` as a label.
- **Account & history**: order cards with colored status badges (Diproses, Dikemas, Dikirim, Selesai, Dibatalkan), shipping/payment/delivery-estimate info, event timeline, **Batalkan Pesanan** button (only while Diproses) with a confirmation dialog, loading state, error state with **Coba Lagi**, and an empty state.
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
| `GET` | `/api/products` | public | Active products (storefront); `?scope=all` for Admin, including drafts |
| `POST` | `/api/admin/products` | Admin | Create product (`201`) |
| `PUT` | `/api/admin/products/:id` | Admin | Update product |
| `DELETE` | `/api/admin/products/:id` | Admin | Delete product (returns the deleted product for Undo) |
| `POST` | `/api/admin/products/restore` | Admin | Restore a deleted product |
| `POST` | `/api/admin/catalog/reset` | Admin | Reset the catalog to the 16 sample products |
| `POST` | `/api/orders` | User | Create an order (`201`); totals, prices, stock, and order number are computed server-side |
| `GET` | `/api/orders` | User | List the signed-in user's own orders |
| `POST` | `/api/orders/:id/cancel` | User | Cancel the user's own order while it is still `processing` |
| `GET` | `/api/admin/orders` | Admin | All orders (with ordering account & timeline) + `summary` |
| `GET` | `/api/admin/orders/:id` | Admin | Detail of a single order |
| `PATCH` | `/api/admin/orders/:id/status` | Admin | Change status (`{ status, note? }`) following the allowed flow |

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
| `orders` | Orders: owner, status, customer & item snapshots, shipping, total, estimate, timestamps |
| `order_events` | Timeline: status, note, actor, actor role, timestamp |
| `meta` | Seed markers (e.g. initial catalog already seeded) |

**Browser — `localStorage` per user (`user` role only):**

| Key | Content |
| --- | --- |
| `kana.cart.v1.<userId>` | Bag contents |
| `kana.wishlist.v1.<userId>` | Wishlist |

Legacy keys `kana.users.v1`, `kana.session.v1`, `kana.catalog.v1`, and `kana.orders.v1.<userId>` are no longer used; old data left in a browser can be deleted. Bag and wishlist are not sent to the server until checkout and do not sync across devices.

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
- **Remaining limits (not production-ready):** no HTTPS/TLS, email verification, password reset, 2FA, session rotation, admin audit log, or real payments. SQLite + in-memory rate limiting only fit a single process / single instance. The demo passwords (`admin123`, `user123`) are public — do not use real personal data.
- **Clearly simulated:** QRIS codes are generated locally in the browser and are not official/acquirer QRIS; payments are not processed; shipping does not actually happen; delivery estimates are informational text only. All products, prices, reviews, addresses and contacts are fictional.

## ♿ Accessibility & responsiveness

- Skip link, focus trap in every dialog, Escape/backdrop close, focus return to the trigger, ARIA attributes (`aria-expanded`, `aria-invalid`, `aria-describedby`, `aria-live`, `role="tablist"` / `"tab"` / `"tabpanel"`), and `prefers-reduced-motion` support.
- Loading/error states are announced via `aria-live` / `role="alert"`; busy buttons use `aria-busy` and `disabled`.
- Tested from 320–1440 px with no horizontal overflow: navigation collapses into a drawer, catalog filters fold, the admin dashboard stacks into cards, order tabs & modal adapt to small screens, and each checkout step starts from the top.

## 🧪 Testing

```bash
npm test
```

`server/api.test.js` runs 8 integration tests against the Express app with a temporary SQLite database: API health & public catalog, demo login & HttpOnly cookie, registration validation & unique email & forced `user` role, admin product CRUD including drafts/restore/reset, order total recomputation & stock decrement, insufficient-stock rollback, user cancellation, and admin order list/summary/status flow/cancellation. For manual QA, run `npm run dev` or `npm run build && npm start`.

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
  security.js             # scrypt hashing, session tokens, cookies, parsing
  api.test.js             # node:test integration tests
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
    orders.js             # status metadata, actions, time formatting
    utils.js              # IDR/date formatting, discounts
    qris.js               # simulated QRIS payload (EMVCo TLV, CRC16-CCITT) & local QR matrix
  components/             # pages & UI pieces (AuthPages, AccountPage, AdminPage,
                          # AdminProductForm, ConfirmDialog, GateScreens, CheckoutModal,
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
    responsive.css        # media queries & touch devices
  styles.css              # imports every stylesheet
```

Fonts: Instrument Serif and Manrope Variable (bundled via `@fontsource`, no external requests). Icons: `lucide-react`. QR generator: `qrcode-generator` (runs locally in the browser).

---

<div align="center">
  <sub>KANA — Atelier Aksesori · fictional demo storefront · React 19 · Vite 6 · Express 5 · SQLite</sub>
</div>
