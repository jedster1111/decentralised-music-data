import { createRoot } from 'react-dom/client'
import { App } from './App'
import './style.css'
import { Publisher, publisherOrigin } from './catalogue/Publisher'

const publishing = import.meta.env.MODE === 'apple' && location.origin === publisherOrigin
createRoot(document.getElementById('root')!).render(publishing ? <Publisher /> : <App />)
