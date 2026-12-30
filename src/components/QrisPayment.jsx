import { useMemo } from 'react'
import { QrCode, ShieldCheck } from 'lucide-react'
import { buildQrisPayload, createQrMatrix, QRIS_MERCHANT } from '../lib/qris'
import { formatIDR } from '../lib/utils'
import { useI18n } from '../context/I18nContext'

export default function QrisPayment({ amount }) {
  const { t } = useI18n()
  const qris = useMemo(() => {
    const payload = buildQrisPayload({ amount })
    return { payload, ...createQrMatrix(payload) }
  }, [amount])

  return (
    <section className="qris" aria-labelledby="qris-title" data-qris-payload={qris.payload}>
      <header className="qris__head">
        <div>
          <span className="qris__eyebrow">
            <QrCode size={14} strokeWidth={2} aria-hidden="true" />
            {t('Pembayaran QRIS')}
          </span>
          <h4 className="qris__title" id="qris-title">
            {t('Pindai untuk membayar')}
          </h4>
          <p className="qris__lead">
            {t('Buka GoPay, OVO, DANA, atau aplikasi bank yang mendukung QRIS, lalu pindai kode di samping. Nominal terisi otomatis sesuai total pesanan.')}
          </p>
        </div>
        <span className="qris__badge">QRIS</span>
      </header>

      <div className="qris__grid">
        <div className="qris__code-wrap">
          <div className="qris__code">
            <svg
              viewBox={`0 0 ${qris.count} ${qris.count}`}
              role="img"
              aria-label={`${t('Kode QRIS')} ${formatIDR(amount)} — KANA Atelier Aksesori`}
              shapeRendering="crispEdges"
            >
              <rect width={qris.count} height={qris.count} fill="#ffffff" />
              <path d={qris.path} fill="#1c1a17" />
            </svg>
          </div>
          <span className="qris__amount">{formatIDR(amount)}</span>
          <span className="qris__status">
            <span className="qris__dot" aria-hidden="true" />
            {t('Menunggu pembayaran')}
          </span>
        </div>

        <dl className="qris__meta">
          <div>
            <dt>Merchant</dt>
            <dd>KANA — Atelier Aksesori</dd>
          </div>
          <div>
            <dt>{t('NMID (demo)')}</dt>
            <dd>{QRIS_MERCHANT.nmid}</dd>
          </div>
          <div>
            <dt>{t('Kota')}</dt>
            <dd>Jakarta Selatan</dd>
          </div>
          <div>
            <dt>{t('Metode')}</dt>
            <dd>{t('QRIS Dinamis · IDR')}</dd>
          </div>
        </dl>
      </div>

      <p className="qris__note">
        <ShieldCheck size={14} strokeWidth={1.8} aria-hidden="true" />
        {t('QRIS simulasi: kode dibuat lokal di peramban dan tidak terhubung ke bank, acquirer, atau penyedia pembayaran nyata. Nominal mengikuti total pesanan saat ini.')}
      </p>
    </section>
  )
}
