export const formatIDR = (value) =>
  'Rp' + new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Number(value) || 0)

export const discountPercent = (price, compareAt) => {
  if (!compareAt || compareAt <= price) return 0
  return Math.round(((compareAt - price) / compareAt) * 100)
}

export const classNames = (...parts) => parts.filter(Boolean).join(' ')

export const scrollToTop = () => {
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
}

export const formatDateID = (date) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(date)
