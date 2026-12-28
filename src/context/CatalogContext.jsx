import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from './AuthContext'

const CatalogContext = createContext(null)

function catalogEndpoint(role) {
  return role === 'admin' ? '/api/products?scope=all' : '/api/products'
}

/** Melampirkan jumlah pemantau (khusus admin) agar lencana di daftar produk ikut segar setelah edit. */
function withWatchers(product, watchers) {
  const source = watchers && typeof watchers === 'object' ? watchers : product?.watchers
  return {
    ...product,
    watchers: {
      stock: Number(source?.stock) || 0,
      price: Number(source?.price) || 0,
    },
  }
}

export function CatalogProvider({ children }) {
  const { user, authReady } = useAuth()
  const role = user?.role ?? 'guest'
  const [products, setProducts] = useState([])
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const readyRef = useRef(false)
  const roleRef = useRef(role)
  roleRef.current = role

  useEffect(() => {
    if (!authReady) return undefined
    let active = true
    const controller = new AbortController()
    api
      .get(catalogEndpoint(role), { signal: controller.signal })
      .then((data) => {
        if (!active) return
        setProducts(Array.isArray(data?.products) ? data.products : [])
        readyRef.current = true
        setReady(true)
        setError('')
      })
      .catch((requestError) => {
        if (!active || requestError?.name === 'AbortError') return
        if (!readyRef.current) setError(requestError.message)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [authReady, role])

  /** Memuat ulang katalog dari server (dipakai setelah pesanan mengubah stok). */
  const refresh = useCallback(async () => {
    try {
      const data = await api.get(catalogEndpoint(roleRef.current))
      const list = Array.isArray(data?.products) ? data.products : []
      setProducts(list)
      readyRef.current = true
      setReady(true)
      setError('')
      return list
    } catch (requestError) {
      if (!readyRef.current) setError(requestError.message)
      throw requestError
    }
  }, [])

  const createProduct = useCallback(async (input) => {
    try {
      const data = await api.post('/api/admin/products', input)
      const product = withWatchers(data.product, data.watchers)
      setProducts((previous) => [...previous, product])
      return { ok: true, product }
    } catch (requestError) {
      return {
        ok: false,
        errors: requestError.data?.errors || {
          form: requestError.message || 'Produk tidak dapat disimpan.',
        },
      }
    }
  }, [])

  const updateProduct = useCallback(async (id, input) => {
    try {
      const data = await api.put(`/api/admin/products/${encodeURIComponent(id)}`, input)
      const product = withWatchers(data.product, data.watchers)
      setProducts((previous) =>
        previous.map((item) => (item.id === id ? product : item)),
      )
      return { ok: true, product }
    } catch (requestError) {
      return {
        ok: false,
        errors: requestError.data?.errors || {
          form: requestError.message || 'Perubahan produk tidak dapat disimpan.',
        },
      }
    }
  }, [])

  const deleteProduct = useCallback(async (id) => {
    try {
      const data = await api.delete(`/api/admin/products/${encodeURIComponent(id)}`)
      setProducts((previous) => previous.filter((product) => product.id !== id))
      return { ok: true, product: data.product }
    } catch (requestError) {
      return { ok: false, error: requestError.message || 'Produk tidak dapat dihapus.' }
    }
  }, [])

  /** Mengembalikan produk yang baru dihapus (untuk aksi "Urungkan"). */
  const restoreProduct = useCallback(async (snapshot) => {
    try {
      const data = await api.post('/api/admin/products/restore', { product: snapshot })
      const product = withWatchers(data.product, data.watchers)
      setProducts((previous) => {
        if (previous.some((item) => item.id === product.id || item.slug === product.slug)) {
          return previous
        }
        return [...previous, product]
      })
      return { ok: true, product }
    } catch (requestError) {
      return { ok: false, error: requestError.message || 'Produk tidak dapat dikembalikan.' }
    }
  }, [])

  const resetCatalog = useCallback(async () => {
    try {
      const data = await api.post('/api/admin/catalog/reset')
      setProducts(Array.isArray(data?.products) ? data.products : [])
      return { ok: true }
    } catch (requestError) {
      return { ok: false, error: requestError.message || 'Katalog tidak dapat dikembalikan.' }
    }
  }, [])

  const value = useMemo(() => {
    // Storefront hanya menampilkan produk aktif yang belum dihapus.
    const visibleProducts = products.filter(
      (product) => product.status === 'active' && Array.isArray(product.images) && product.images.length > 0,
    )
    const byId = new Map(visibleProducts.map((product) => [product.id, product]))
    const bySlug = new Map(visibleProducts.map((product) => [product.slug, product]))

    return {
      products,
      visibleProducts,
      ready,
      error,
      refresh,
      getById: (id) => byId.get(id) || null,
      getBySlug: (slug) => bySlug.get(slug) || null,
      getFeatured: () =>
        visibleProducts
          .filter((product) => Number(product.featured) > 0)
          .sort((a, b) => a.featured - b.featured),
      getRelated: (product, limit = 4) => {
        const same = visibleProducts.filter((item) => item.id !== product.id && item.category === product.category)
        const others = visibleProducts.filter((item) => item.id !== product.id && item.category !== product.category)
        return [...same, ...others].slice(0, limit)
      },
      getCount: (categoryId) => visibleProducts.filter((product) => product.category === categoryId).length,
      createProduct,
      updateProduct,
      deleteProduct,
      restoreProduct,
      resetCatalog,
    }
  }, [
    products,
    ready,
    error,
    refresh,
    createProduct,
    updateProduct,
    deleteProduct,
    restoreProduct,
    resetCatalog,
  ])

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
}

export function useCatalog() {
  const context = useContext(CatalogContext)
  if (!context) throw new Error('useCatalog harus dipakai di dalam CatalogProvider')
  return context
}
