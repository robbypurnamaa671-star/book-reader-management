import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { initStore } from './services/store'
import './styles/index.css'
import { dismissSplash } from './splash'

const root = createRoot(document.getElementById('root')!)
initStore().finally(() =>
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
).finally(dismissSplash)
