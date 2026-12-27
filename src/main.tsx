import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Links de e-mail do Supabase voltam com erro no endereço (ex.: link já usado). Guardamos para explicar na tela de login.
try {
  const p = new URLSearchParams(location.hash.slice(1) || location.search)
  if (p.get('error_code') || p.get('error')) {
    sessionStorage.setItem('clinova-auth-link', p.get('error_code') || p.get('error') || 'erro')
    history.replaceState(null, '', location.pathname)
  }
} catch { /* sem armazenamento */ }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}
