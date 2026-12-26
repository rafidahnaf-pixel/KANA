import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const API_PROXY = {
  '/api': {
    target: 'http://127.0.0.1:3001',
    changeOrigin: false,
  },
}

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: '127.0.0.1',
    proxy: API_PROXY,
  },
  preview: {
    port: 4173,
    host: '127.0.0.1',
    proxy: API_PROXY,
  },
  // Bundle aplikasi saat ini ~500 kB (143 kB gzip) — ambang peringatan Vite dinaikkan sedikit.
  build: {
    chunkSizeWarningLimit: 650,
  },
})
