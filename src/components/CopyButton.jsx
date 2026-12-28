import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { copyText } from '../lib/share'

/** Tombol salin dengan umpan balik visual & aria-live ("Tersalin!"). */
export default function CopyButton({
  value,
  label = 'Salin Tautan',
  copiedLabel = 'Tersalin!',
  className = 'btn btn--outline btn--sm',
  iconSize = 15,
  onResult,
}) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current)
    },
    [],
  )

  const handleCopy = async () => {
    const ok = await copyText(value)
    if (ok) {
      setCopied(true)
      if (timer.current) window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 2200)
    }
    if (onResult) onResult(ok)
  }

  return (
    <button
      type="button"
      className={`${className}${copied ? ' is-copied' : ''}`}
      onClick={handleCopy}
      aria-live="polite"
    >
      {copied ? (
        <Check size={iconSize} strokeWidth={2.1} aria-hidden="true" />
      ) : (
        <Copy size={iconSize} strokeWidth={1.8} aria-hidden="true" />
      )}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  )
}
