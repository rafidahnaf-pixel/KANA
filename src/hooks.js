import { useCallback, useEffect, useRef, useState } from 'react'

export function useStoredState(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const raw = window.localStorage.getItem(key)
      return raw !== null ? JSON.parse(raw) : initialValue
    } catch {
      return initialValue
    }
  })

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Penyimpanan lokal tidak tersedia (mode privat); state tetap berjalan di memori.
    }
  }, [key, value])

  return [value, setValue]
}

function parseHash() {
  const raw = window.location.hash.replace(/^#/, '') || '/'
  const [pathPart, queryPart = ''] = raw.split('?')
  let path = pathPart || '/'
  if (!path.startsWith('/')) path = `/${path}`
  const params = new URLSearchParams(queryPart)
  return { path, params }
}

export function useRoute() {
  const [route, setRoute] = useState(parseHash)

  useEffect(() => {
    const handleChange = () => setRoute(parseHash())
    window.addEventListener('hashchange', handleChange)
    return () => window.removeEventListener('hashchange', handleChange)
  }, [])

  return route
}

export function navigate(to) {
  const normalized = to.startsWith('/') ? to : `/${to}`
  const target = `#${normalized}`
  if (window.location.hash === target) {
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    return
  }
  window.location.hash = target
}

export function buildShopUrl({ category, sort, q, price } = {}) {
  const params = new URLSearchParams()
  if (category && category !== 'all') params.set('category', category)
  if (sort && sort !== 'featured') params.set('sort', sort)
  if (q && q.trim()) params.set('q', q.trim())
  if (price && price !== 'all') params.set('price', price)
  const query = params.toString()
  return `/shop${query ? `?${query}` : ''}`
}

export function useEscape(handler, active = true) {
  const stable = useCallback(handler, [handler])
  useEffect(() => {
    if (!active) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') stable(event)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [active, stable])
}

export function useFocusTrap(active = true) {
  const containerRef = useRef(null)

  useEffect(() => {
    if (!active) return undefined
    const node = containerRef.current
    if (!node) return undefined
    const previous = document.activeElement

    const getFocusable = () =>
      Array.from(
        node.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.getClientRects().length > 0)

    if (!node.contains(document.activeElement)) {
      const initial = node.querySelector('[data-autofocus]') || getFocusable()[0] || node
      initial.focus({ preventScroll: true })
    }

    const onKeyDown = (event) => {
      if (event.key !== 'Tab') return
      const items = getFocusable()
      if (items.length === 0) {
        event.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    node.addEventListener('keydown', onKeyDown)
    return () => {
      node.removeEventListener('keydown', onKeyDown)
      if (previous && typeof previous.focus === 'function' && document.contains(previous)) {
        previous.focus({ preventScroll: true })
      }
    }
  }, [active])

  return containerRef
}
