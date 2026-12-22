import { createRoot } from 'react-dom/client'
import { LocalManager } from './LocalManager'
import '../../shared/style.css'
import './local.css'

createRoot(document.getElementById('root')!).render(<LocalManager />)
