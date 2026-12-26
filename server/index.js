import { openDatabase } from './db.js'
import { createApp } from './app.js'

const port = Number(process.env.PORT || 3001)
const host = process.env.HOST || '127.0.0.1'
const db = openDatabase()
const app = createApp({ db })

const server = app.listen(port, host, () => {
  console.log(`KANA API berjalan di http://${host}:${port}`)
})

let closing = false
function shutdown(signal) {
  if (closing) return
  closing = true
  console.log(`\n${signal} diterima — menutup server KANA…`)
  server.close(() => {
    try {
      db.close()
    } catch {
      // Database mungkin sudah tertutup.
    }
    process.exit(0)
  })
  setTimeout(() => process.exit(1), 5000).unref()
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
