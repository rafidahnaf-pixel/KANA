import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/instrument-serif/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import '@fontsource-variable/manrope/index.css'
import './styles.css'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import { CatalogProvider } from './context/CatalogContext'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <CatalogProvider>
        <App />
      </CatalogProvider>
    </AuthProvider>
  </StrictMode>,
)
