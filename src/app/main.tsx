import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '../styles/fonts'
import '../styles/tokens.css'
import '../styles/base.css'
import '../styles/depth.css'
import { App } from './App'
import { reloadOnStaleChunk } from './reloadOnStaleChunk'
import { preloadPage } from './routes'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

reloadOnStaleChunk()

// The opened page's code starts downloading now, before the first render asks for it.
preloadPage(window.location.pathname)

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
