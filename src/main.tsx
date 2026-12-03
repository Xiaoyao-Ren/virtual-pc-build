import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { Entry } from './app/Entry'
import { ErrorBoundary } from './ui/ErrorBoundary'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary><Entry search={location.search} /></ErrorBoundary>
  </StrictMode>,
)
