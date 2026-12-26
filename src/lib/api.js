/* Klien API KANA. Semua permintaan memakai cookie sesi HttpOnly dari server
   yang sama; tidak ada token yang disimpan di JavaScript/localStorage. */

export class ApiError extends Error {
  constructor(message, status = 0, data = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

async function parseResponse(response) {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

export async function apiRequest(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new ApiError(
      'Tidak dapat terhubung ke server KANA. Pastikan backend berjalan, lalu coba lagi.',
      0,
      null,
    )
  }

  const data = await parseResponse(response)
  if (!response.ok) {
    throw new ApiError(
      data?.error || 'Permintaan tidak dapat diproses. Silakan coba lagi.',
      response.status,
      data,
    )
  }
  return data
}

export const api = {
  get: (path, options = {}) => apiRequest(path, { ...options, method: 'GET' }),
  post: (path, body = {}, options = {}) => apiRequest(path, { ...options, method: 'POST', body }),
  put: (path, body = {}, options = {}) => apiRequest(path, { ...options, method: 'PUT', body }),
  patch: (path, body = {}, options = {}) => apiRequest(path, { ...options, method: 'PATCH', body }),
  delete: (path, options = {}) => apiRequest(path, { ...options, method: 'DELETE' }),
}
