import { readFileSync } from 'node:fs'
import { createProxy, publicDestination } from './tapProxy.js'

const excluded = JSON.parse(readFileSync(new URL('./excluded.json', import.meta.url)))
createProxy((authority) => publicDestination(authority, excluded)).listen(3128, '0.0.0.0')
