import { useEffect, useState } from 'react'
import {
  AlertCircle,
  ArrowUpRight,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Heart,
  Info,
  Laptop,
  LayoutDashboard,
  LockKeyhole,
  LogIn,
  Minus,
  Plus,
  RotateCcw,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Tablet,
  Tag,
  Truck,
} from 'lucide-react'
import { discountPercent, formatIDR, classNames } from '../lib/utils'
import { getCategoryLabel, MAX_QTY_PER_ITEM } from '../data/products'
import { LOW_STOCK_THRESHOLD } from '../data/catalog'
import { BAG_DEVICES, evaluateBagFit, formatDeviceSize } from '../lib/bagFit'
import { buildFitGuidance } from '../lib/fit'
import { useAuth } from '../context/AuthContext'
import Stars from './Stars'

const DEVICE_ICONS = { 'phone-61': Smartphone, 'phone-67': Smartphone, 'tablet-11': Tablet, 'laptop-13': Laptop }

function FitCard({ product, sizes }) {
  const { parsed, list } = buildFitGuidance(product, sizes)
  const [deviceId, setDeviceId] = useState('phone-61')
  const isBag = parsed.category === 'bags'
  const genericRows = (Array.isArray(product.specs) ? product.specs : []).filter(
    (spec) => Array.isArray(spec) && /^(dimensi|panjang|ukuran)$/i.test(String(spec[0] || '').trim()),
  )

  if (!isBag && list.length === 0 && genericRows.length === 0) return null

  const device = BAG_DEVICES.find((item) => item.id === deviceId) || BAG_DEVICES[0]
  const verdict = evaluateBagFit(parsed.bag, device)
  const missingProfile = list.some((entry) => entry.verdict === 'info')

  return (
    <section
      className={`fit-card${isBag ? ' fit-card--bag' : ''}`}
      aria-label={isBag ? 'Cek muat barang di dalam tas' : 'Panduan ukuran'}
    >
      <div className="fit-card__head">
        <span className="fit-card__icon" aria-hidden="true">
          <Ruler size={17} strokeWidth={1.8} />
        </span>
        <div>
          <h3 className="fit-card__title">{isBag ? 'Cek Muat' : 'Panduan Ukuran'}</h3>
          <p className="fit-card__sub">
            {isBag
              ? 'Perkiraan barang yang muat di dalam tas ini.'
              : 'Dicocokkan dengan profil ukuran di akun Anda.'}
          </p>
        </div>
      </div>

      {isBag ? (
        parsed.bag ? (
          <>
            <div className="fit-devices" role="group" aria-label="Pilih perangkat untuk dicek">
              {BAG_DEVICES.map((item) => {
                const DeviceIcon = DEVICE_ICONS[item.id] || Smartphone
                const active = item.id === device.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`fit-device${active ? ' is-active' : ''}`}
                    onClick={() => setDeviceId(item.id)}
                    aria-pressed={active}
                  >
                    <DeviceIcon size={15} strokeWidth={1.8} aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                )
              })}
            </div>
            <div
              className={`fit-verdict${verdict.fits ? ' is-fit' : ' is-tight'}`}
              role="status"
              aria-live="polite"
            >
              {verdict.fits ? (
                <CheckCircle2 size={17} strokeWidth={1.9} aria-hidden="true" />
              ) : (
                <AlertCircle size={17} strokeWidth={1.9} aria-hidden="true" />
              )}
              <p>
                <strong>
                  {verdict.fits ? `Muat untuk ${device.label}` : `Belum muat untuk ${device.label}`}
                </strong>
                <span>
                  {device.hint} · {formatDeviceSize(device)} · ruang tas {parsed.bag.width} ×{' '}
                  {parsed.bag.height} × {parsed.bag.depth} cm.
                  {!verdict.thicknessOk ? ' Ketebalan tas dapat mengurangi kelapangan.' : ''}
                </span>
              </p>
            </div>
            <p className="fit-card__note">
              Perkiraan berdasarkan dimensi produk — bahan dan potongan tas dapat memengaruhi ruang nyata.
            </p>
          </>
        ) : (
          <p className="fit-card__note">
            Dimensi tas belum dicantumkan di spesifikasi, jadi perhitungan Cek Muat belum tersedia.
          </p>
        )
      ) : (
        <>
          <ul className="fit-list">
            {list.length > 0
              ? list.map((entry, index) => {
                  const Icon =
                    entry.verdict === 'ok' ? CheckCircle2 : entry.verdict === 'warn' ? AlertCircle : Info
                  return (
                    <li key={index} className={`fit-list__item fit-list__item--${entry.verdict}`}>
                      <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
                      <span>
                        <strong>{entry.label}:</strong> {entry.text}
                      </span>
                    </li>
                  )
                })
              : genericRows.map(([label, value], index) => (
                  <li key={index} className="fit-list__item fit-list__item--info">
                    <Info size={16} strokeWidth={1.9} aria-hidden="true" />
                    <span>
                      <strong>{label}:</strong> {value}
                    </span>
                  </li>
                ))}
          </ul>
          {missingProfile ? (
            <p className="fit-card__note">
              <a href="#/akun?bagian=ukuran">Lengkapi profil ukuran di Akun Saya</a> agar panduan ini
              menyesuaikan ukuran Anda.
            </p>
          ) : null}
        </>
      )}
    </section>
  )
}

const ACCORDION_ITEMS = [
  { id: 'specs', label: 'Detail & bahan' },
  { id: 'care', label: 'Perawatan' },
  { id: 'shipping', label: 'Pengiriman & retur' },
]

export default function ProductPurchase({
  product,
  onAdd,
  wished,
  onToggleWishlist,
  onWatchToggle,
  watches = [],
  sizes = null,
  variant = 'page',
  onViewDetails,
}) {
  const { user } = useAuth()
  const role = user?.role ?? 'guest'
  const canShop = role === 'user'
  const isAdmin = role === 'admin'

  const [color, setColor] = useState(product.colors[0].name)
  const [qty, setQty] = useState(1)
  const [openAccordion, setOpenAccordion] = useState('specs')

  const stock = Math.max(0, product.stock)
  const maxQty = Math.min(MAX_QTY_PER_ITEM, stock)
  const soldOut = maxQty <= 0
  const hasRating = product.rating > 0 || product.reviews > 0
  const wishlisted = canShop && Boolean(wished)
  const ownWatches = canShop && Array.isArray(watches) ? watches : []
  const stockWatch = ownWatches.find((watch) => watch.productId === product.id && watch.kind === 'stock')
  const priceWatch = ownWatches.find((watch) => watch.productId === product.id && watch.kind === 'price')
  const watchingStock = Boolean(stockWatch)
  const watchingPrice = Boolean(priceWatch)

  useEffect(() => {
    setColor(product.colors[0].name)
    setQty(1)
    setOpenAccordion('specs')
  }, [product.id, product.colors])

  useEffect(() => {
    setQty((value) => Math.min(Math.max(1, maxQty), value))
  }, [maxQty])

  const discount = discountPercent(product.price, product.compareAt)
  const installment = Math.round(product.price / 3)
  const canDecrease = qty > 1
  const canIncrease = qty < maxQty

  const stockText = soldOut
    ? 'Stok habis — produk ini sedang tidak tersedia.'
    : stock <= LOW_STOCK_THRESHOLD
      ? `Tersisa ${stock} unit — segera miliki sebelum habis.`
      : product.isLimited
        ? 'Edisi terbatas · produksi dalam jumlah kecil · siap dikirim dalam 1×24 jam kerja'
        : 'Siap dikirim dalam 1×24 jam kerja'

  const handleAdd = () => {
    if (!canShop || soldOut) return
    onAdd(product, color, qty)
  }

  return (
    <div className={`purchase purchase--${variant}`}>
      <div className="purchase__eyebrow">
        <span className="eyebrow">{getCategoryLabel(product.category)}</span>
        <span className="purchase__sku">Ref. KNA–{product.id.slice(0, 3).toUpperCase()}</span>
      </div>

      {variant === 'quick' ? (
        <h2 className="purchase__title">{product.name}</h2>
      ) : (
        <h1 className="purchase__title">{product.name}</h1>
      )}

      {hasRating ? (
        <div className="purchase__rating">
          <Stars value={product.rating} size={14} />
          <span className="purchase__rating-value">{product.rating.toFixed(1)}</span>
          <span className="purchase__rating-reviews">{product.reviews} ulasan pembeli</span>
        </div>
      ) : null}

      <div className="purchase__price-row">
        <span className="purchase__price">{formatIDR(product.price)}</span>
        {product.compareAt ? (
          <>
            <s className="purchase__compare">{formatIDR(product.compareAt)}</s>
            {discount > 0 ? <span className="purchase__discount">Hemat {discount}%</span> : null}
          </>
        ) : null}
      </div>
      <p className="purchase__installment">
        atau 3× {formatIDR(installment)} dengan kartu kredit tertentu · harga termasuk PPN
      </p>

      <p className="purchase__tagline">{product.tagline}</p>
      <p className="purchase__description">{product.description}</p>

      {product.colors.length > 0 ? (
        <div className="purchase__option">
          <div className="purchase__option-head">
            <span className="purchase__label">Warna</span>
            <span className="purchase__selected">{color}</span>
          </div>
          <div className="swatches" role="group" aria-label="Pilih warna">
            {product.colors.map((option) => {
              const active = option.name === color
              return (
                <button
                  key={option.name}
                  type="button"
                  className={`swatch${active ? ' is-active' : ''}`}
                  onClick={() => setColor(option.name)}
                  aria-pressed={active}
                >
                  <span className="swatch__dot" style={{ backgroundColor: option.hex }} aria-hidden="true" />
                  {option.name}
                  {active ? <Check size={13} strokeWidth={2.2} aria-hidden="true" /> : null}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}

      {canShop ? (
        <div className="purchase__option purchase__option--qty">
          <span className="purchase__label">Jumlah</span>
          <div className="qty-stepper" role="group" aria-label="Atur jumlah">
            <button
              type="button"
              onClick={() => setQty((value) => Math.max(1, value - 1))}
              disabled={soldOut || !canDecrease}
              aria-label="Kurangi jumlah"
            >
              <Minus size={15} strokeWidth={2} aria-hidden="true" />
            </button>
            <span aria-live="polite" aria-atomic="true">
              {qty}
            </span>
            <button
              type="button"
              onClick={() => setQty((value) => Math.min(maxQty, value + 1))}
              disabled={soldOut || !canIncrease}
              aria-label="Tambah jumlah"
            >
              <Plus size={15} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <span className={`purchase__stock${soldOut ? ' is-soldout' : ''}`}>{stockText}</span>
        </div>
      ) : (
        <p className={`purchase__stock purchase__stock--solo${soldOut ? ' is-soldout' : ''}`}>{stockText}</p>
      )}

      <div className="purchase__actions">
        {canShop ? (
          <button
            type="button"
            className="btn btn--primary purchase__add"
            onClick={handleAdd}
            disabled={soldOut}
          >
            <ShoppingBag size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>{soldOut ? 'Stok Habis' : 'Tambah ke Tas'}</span>
            {!soldOut ? <span className="purchase__add-price">{formatIDR(product.price * qty)}</span> : null}
          </button>
        ) : isAdmin ? (
          <a href="#/admin" className="btn btn--primary purchase__add purchase__add--gate">
            <LayoutDashboard size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>Buka Dasbor Admin</span>
            <ArrowUpRight size={16} strokeWidth={1.8} aria-hidden="true" className="purchase__gate-arrow" />
          </a>
        ) : (
          <a
            href={`#/masuk?next=${encodeURIComponent(`/product/${product.slug}`)}`}
            className="btn btn--primary purchase__add purchase__add--gate"
          >
            <LogIn size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>Masuk untuk Berbelanja</span>
          </a>
        )}

        <button
          type="button"
          className={`purchase__wish${wishlisted ? ' is-active' : ''}`}
          onClick={() => onToggleWishlist(product)}
          aria-label={
            canShop
              ? wishlisted
                ? 'Hapus dari wishlist'
                : 'Simpan ke wishlist'
              : isAdmin
                ? 'Wishlist khusus akun user'
                : 'Masuk untuk menyimpan ke wishlist'
          }
          aria-pressed={canShop ? wishlisted : undefined}
        >
          <Heart
            size={20}
            strokeWidth={1.6}
            fill={wishlisted ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
        </button>
      </div>

      {!canShop ? (
        <div className="purchase__gate" role="note">
          {isAdmin ? (
            <ShieldCheck size={17} strokeWidth={1.8} aria-hidden="true" />
          ) : (
            <LockKeyhole size={17} strokeWidth={1.8} aria-hidden="true" />
          )}
          {isAdmin ? (
            <p>
              <strong>Mode Admin.</strong> Akun ini terdaftar untuk mengelola katalog dan memproses
              pesanan. Untuk berbelanja, keluar lalu masuk dengan akun user.
            </p>
          ) : (
            <p>
              <strong>Mode lihat saja.</strong> Anda belum masuk. Masuk atau daftar sebagai user
              untuk menambah ke tas, menyimpan wishlist, dan checkout.
            </p>
          )}
        </div>
      ) : null}

      <div className="purchase__watch">
        {soldOut ? (
          <button
            type="button"
            className={`purchase__watch-btn${watchingStock ? ' is-active' : ''}`}
            onClick={() => onWatchToggle?.(product, 'stock')}
            aria-pressed={canShop ? watchingStock : undefined}
            aria-label={
              watchingStock
                ? 'Batalkan daftar tunggu restock'
                : 'Beri tahu saya saat produk ini tersedia kembali'
            }
          >
            {watchingStock ? (
              <BellRing size={16} strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <Bell size={16} strokeWidth={1.8} aria-hidden="true" />
            )}
            <span>
              {watchingStock ? 'Menunggu restock · Batalkan' : 'Beri Tahu Saya Saat Tersedia'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            className={`purchase__watch-btn${watchingPrice ? ' is-active' : ''}`}
            onClick={() => onWatchToggle?.(product, 'price', product.price)}
            aria-pressed={canShop ? watchingPrice : undefined}
            aria-label={
              watchingPrice
                ? `Batalkan pantauan harga, target ${formatIDR(priceWatch.targetPrice ?? product.price)}`
                : `Pantau harga ${product.name}, kabari bila turun di bawah ${formatIDR(product.price)}`
            }
          >
            <Tag size={16} strokeWidth={1.8} aria-hidden="true" />
            <span>
              {watchingPrice
                ? `Memantau harga ≤ ${formatIDR(priceWatch.targetPrice ?? product.price)} · Batalkan`
                : 'Pantau Harga'}
            </span>
          </button>
        )}
        {canShop && (watchingStock || watchingPrice) ? (
          <span className="purchase__watch-hint">
            Kabar dikirim ke lonceng notifikasi di header — tanpa email.
          </span>
        ) : null}
      </div>

      {variant === 'page' ? <FitCard product={product} sizes={sizes} /> : null}

      <ul className="purchase__perks">
        <li>
          <Truck size={17} strokeWidth={1.6} aria-hidden="true" />
          <span>Gratis pengiriman untuk pesanan di atas Rp1.500.000</span>
        </li>
        <li>
          <ShieldCheck size={17} strokeWidth={1.6} aria-hidden="true" />
          <span>Garansi resmi KANA &amp; kartu keaslian di setiap kotak</span>
        </li>
        <li>
          <RotateCcw size={17} strokeWidth={1.6} aria-hidden="true" />
          <span>Retur atau tukar dalam 30 hari tanpa pertanyaan</span>
        </li>
      </ul>

      <div className="accordion">
        {ACCORDION_ITEMS.map((item) => {
          const open = openAccordion === item.id
          return (
            <div key={item.id} className={`accordion__item${open ? ' is-open' : ''}`}>
              <button
                type="button"
                className="accordion__trigger"
                onClick={() => setOpenAccordion(open ? null : item.id)}
                aria-expanded={open}
                aria-controls={`accordion-panel-${item.id}-${variant}`}
              >
                <span>{item.label}</span>
                <Plus size={17} strokeWidth={1.8} aria-hidden="true" className="accordion__icon" />
              </button>
              <div
                id={`accordion-panel-${item.id}-${variant}`}
                className="accordion__panel"
                hidden={!open}
              >
                {item.id === 'specs' ? (
                  <dl className="spec-list">
                    {product.specs.map(([label, value], index) => (
                      <div key={`${label}-${index}`}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                {item.id === 'care' ? <p>{product.care || 'Belum ada panduan perawatan untuk produk ini.'}</p> : null}
                {item.id === 'shipping' ? (
                  <p>
                    Pesanan diproses dalam 1×24 jam kerja. Pengiriman Reguler gratis untuk belanja di
                    atas Rp1.500.000 (2–4 hari kerja), Ekspres Rp75.000 (1–2 hari kerja), dan Prioritas
                    Jabodetabek Rp120.000. Retur atau penukaran diterima dalam 30 hari selama produk
                    belum dipakai dan kelengkapannya utuh.
                  </p>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>

      {variant === 'quick' ? (
        <a
          href={`#/product/${product.slug}`}
          className="purchase__details-link"
          onClick={onViewDetails}
        >
          Lihat halaman produk lengkap
          <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
        </a>
      ) : null}
    </div>
  )
}
