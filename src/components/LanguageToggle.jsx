import { Globe } from 'lucide-react'
import { LANGUAGES, useI18n } from '../context/I18nContext'
import { classNames } from '../lib/utils'

/** Pemilih bahasa ID / EN yang tersimpan di localStorage (kana:lang). */
export default function LanguageToggle({ compact = false, className = '' }) {
  const { lang, setLang } = useI18n()
  return (
    <div
      className={classNames('lang-switch', compact && 'lang-switch--compact', className)}
      role="group"
      aria-label="Bahasa / Language"
    >
      {!compact ? <Globe size={15} strokeWidth={1.8} aria-hidden="true" className="lang-switch__icon" /> : null}
      {LANGUAGES.map((item) => (
        <button
          key={item.id}
          type="button"
          className={classNames('lang-switch__btn', lang === item.id && 'is-active')}
          onClick={() => setLang(item.id)}
          aria-pressed={lang === item.id}
          title={item.name}
          lang={item.id}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}
