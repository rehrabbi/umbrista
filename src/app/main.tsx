import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '../styles/fonts'
import '../styles/tokens.css'
import '../styles/base.css'
import { App } from './App'
import { reloadOnStaleChunk } from './reloadOnStaleChunk'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

reloadOnStaleChunk()

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
