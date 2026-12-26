import { ArrowUp, ArrowUpRight } from 'lucide-react'
import Logo from './Logo'
import { buildShopUrl } from '../hooks'

const SHOP_LINKS = [
  { label: 'Jam Tangan', href: buildShopUrl({ category: 'watches' }) },
  { label: 'Tas', href: buildShopUrl({ category: 'bags' }) },
  { label: 'Kacamata', href: buildShopUrl({ category: 'eyewear' }) },
  { label: 'Perhiasan', href: buildShopUrl({ category: 'jewelry' }) },
  { label: 'Semua Produk', href: buildShopUrl() },
]

const HELP_LINKS = [
  { label: 'FAQ', key: 'faq' },
  { label: 'Pengiriman & Retur', key: 'shipping' },
  { label: 'Panduan Perawatan', key: 'care' },
  { label: 'Hubungi Kami', key: 'contact' },
]

const COMPANY_LINKS = [
  { label: 'Tentang KANA', key: 'about' },
  { label: 'Keberlanjutan', key: 'sustainability' },
]

const SOCIALS = [
  { label: 'Instagram', href: 'https://www.instagram.com/' },
  { label: 'TikTok', href: 'https://www.tiktok.com/' },
  { label: 'Pinterest', href: 'https://www.pinterest.com/' },
]

export default function Footer({ onOpenInfo, onLogoClick }) {
  const year = new Date().getFullYear()

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer__top">
          <div className="site-footer__brand">
            <Logo light onClick={onLogoClick} />
            <p>
              Aksesori yang dirancang dengan tenang dan dibuat dalam jumlah kecil — untuk menemani
              setiap rutinitas dan perjalanan Anda.
            </p>
            <div className="site-footer__socials">
              {SOCIALS.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="social-pill"
                >
                  {social.label}
                  <ArrowUpRight size={13} strokeWidth={2} aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          <nav className="site-footer__col" aria-label="Belanja">
            <h3>Belanja</h3>
            <ul>
              {SHOP_LINKS.map((link) => (
                <li key={link.label}>
                  <a href={`#${link.href}`}>{link.label}</a>
                </li>
              ))}
              <li>
                <a href="#/journal">Jurnal</a>
              </li>
            </ul>
          </nav>

          <nav className="site-footer__col" aria-label="Bantuan">
            <h3>Bantuan</h3>
            <ul>
              {HELP_LINKS.map((link) => (
                <li key={link.key}>
                  <button type="button" onClick={() => onOpenInfo(link.key)}>
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <nav className="site-footer__col" aria-label="Perusahaan">
            <h3>Perusahaan</h3>
            <ul>
              {COMPANY_LINKS.map((link) => (
                <li key={link.key}>
                  <button type="button" onClick={() => onOpenInfo(link.key)}>
                    {link.label}
                  </button>
                </li>
              ))}
              <li>
                <button type="button" onClick={() => onOpenInfo('contact')}>
                  Studio Jakarta
                </button>
              </li>
            </ul>
            <div className="site-footer__studio">
              <span>Jl. Senopati Raya No. 24</span>
              <span>Kebayoran Baru, Jakarta Selatan</span>
              <span>halo@kana-atelier.id</span>
            </div>
          </nav>
        </div>

        <div className="site-footer__bottom">
          <div className="site-footer__legal">
            <span>© {year} KANA Atelier. Semua hak dilindungi.</span>
            <button type="button" onClick={() => onOpenInfo('privacy')}>
              Kebijakan Privasi
            </button>
            <button type="button" onClick={() => onOpenInfo('terms')}>
              Syarat &amp; Ketentuan
            </button>
          </div>
          <div className="site-footer__payments" aria-label="Metode pembayaran yang diterima">
            {['BCA', 'GoPay', 'QRIS', 'Visa', 'Mastercard', 'JCB'].map((pay) => (
              <span key={pay}>{pay}</span>
            ))}
          </div>
        </div>

        <div className="site-footer__meta">
          <span>Purwarupa storefront dengan backend KANA — akun dan pesanan tersimpan di server; pembayaran disimulasikan.</span>
          <button
            type="button"
            className="site-footer__top-btn"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            Kembali ke atas
            <ArrowUp size={14} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="site-footer__wordmark" aria-hidden="true">
        KANA
      </div>
    </footer>
  )
}
