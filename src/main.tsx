import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { readUrlParams } from './app/url'
import { resolveStartState } from './app/start'
import { createAppStore } from './app/store'
import { am5Content } from './content/am5'
import { DebugPage } from './debug/DebugPage'
import { ErrorBoundary } from './ui/ErrorBoundary'

const params = readUrlParams(location.search)
const start = resolveStartState(am5Content, params)
const store = createAppStore(am5Content, start, params.guide)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      {params.debug ? <DebugPage content={am5Content} /> : <App store={store} />}
    </ErrorBoundary>
  </StrictMode>,
)
