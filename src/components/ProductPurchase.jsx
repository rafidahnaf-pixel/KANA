import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  Check,
  Heart,
  LayoutDashboard,
  LockKeyhole,
  LogIn,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react'
import { discountPercent, formatIDR, classNames } from '../lib/utils'
import { getCategoryLabel, MAX_QTY_PER_ITEM } from '../data/products'
import { LOW_STOCK_THRESHOLD } from '../data/catalog'
import { useAuth } from '../context/AuthContext'
import Stars from './Stars'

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
