import { createRoot } from 'react-dom/client'
import { loadExamples } from './library/examples'
import { App } from './App'
import './style.css'

const root = createRoot(document.getElementById('root')!)
try {
  root.render(<App examples={{ saves: loadExamples(), warnings: [] }} />)
} catch (error) {
  root.render(
    <main>
      <h1>Couldn’t load examples</h1>
      <pre>{String(error)}</pre>
    </main>,
  )
}
