import { build } from 'vite'
import { createJourney } from '../demos/north-pier/journey.js'

// Build only the local manager, in memory. The regular app's sign-in, search
// middleware and public write path are outside this entry point.
const { output } = await build({
  root: 'demos/local-manager',
  configFile: false,
  build: { write: false },
})
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css' }
const manager = output.map(({ fileName, code, source }) => [
  fileName === 'index.html' ? '/' : '/' + fileName,
  [types[fileName.split('.').pop()], code ?? source],
])
const port = Number(process.env.PORT || 5176)
createJourney(manager).listen(port, '127.0.0.1', () => {
  console.log('Manager   http://127.0.0.1:' + port + '/')
  console.log('Player    http://127.0.0.1:' + port + '/player')
})
