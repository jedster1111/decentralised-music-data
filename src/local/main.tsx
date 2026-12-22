import { createRoot } from 'react-dom/client'
import { LocalManager } from './LocalManager'
import '../style.css'
import './local.css'

createRoot(document.getElementById('root')!).render(<LocalManager />)
