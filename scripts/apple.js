import { build } from 'vite'
import { serve, startPlayer } from '../north-pier/apple.js'

// Separate browser origins keep the two OAuth sessions apart. Soundings also runs alone.
const { output } = await build({ mode: 'apple', configFile: false, build: { write: false } })
const files = output.map(({ fileName, code, source }) => [fileName, code ?? source])
serve(5177, 'Publisher', files)
serve(5178, 'Manager', files)
startPlayer()
