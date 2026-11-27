import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { removeInjectedCaption } from './utils/removeInjectedCaption'

const stopCaptionCleanup = removeInjectedCaption()
if (import.meta.hot) import.meta.hot.dispose(stopCaptionCleanup)

// Load each workspace with its own styles to preserve both interfaces.
const pathname = window.location.pathname.replace(/\/+$/, '')
const { default: App } = pathname === '/admin'
  ? await import('./pages/admin/SmartAdmin.jsx')
  : pathname === '/giang-vien'
    ? await import('./pages/GiangVien/LecturerApp.jsx')
    : await import('./App.jsx')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
