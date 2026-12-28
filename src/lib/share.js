/* Utilitas berbagi tautan publik KANA: URL absolut berbasis hash & salin ke papan klip. */

export function appUrl(hashPath = '/') {
  const normalized = hashPath.startsWith('/') ? hashPath : `/${hashPath}`
  const { origin, pathname, search } = window.location
  return `${origin}${pathname}${search}#${normalized}`
}

export async function copyText(text) {
  const value = String(text || '')
  if (!value) return false
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
      return true
    }
  } catch {
    // Lanjut ke cara lama di bawah bila Clipboard API ditolak peramban.
  }
  try {
    const area = document.createElement('textarea')
    area.value = value
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.top = '-1000px'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}
