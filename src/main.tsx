import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { syncAccount } from './store/auth'
import { applyPalette } from './store/shop'

void syncAccount().finally(() => {
  applyPalette()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
