import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'

const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml' }

export function serve(port, name, files, frames = "'none'") {
  const pages = new Map(files)
  const policy =
    "default-src 'self'; connect-src 'self' https:; frame-ancestors 'none'; frame-src " + frames
  const server = createServer((req, res) => {
    const path = URL.parse(req.url, 'http://127.0.0.1')?.pathname
    const file = path === '/' ? 'index.html' : path?.slice(1)
    if (req.method !== 'GET' || !pages.has(file)) return res.writeHead(404).end()
    res
      .writeHead(200, {
        'Content-Type': types[file.split('.').pop()] + '; charset=utf-8',
        'Content-Security-Policy': policy,
        'Cache-Control': 'no-store',
      })
      .end(pages.get(file))
  })
  return server.listen(port, '127.0.0.1', () => console.log(name, 'http://127.0.0.1:' + port + '/'))
}

export function startPlayer() {
  const files = [
    'apple.html',
    'apple.js',
    'catalogue.js',
    'publicRecords.js',
    'style.css',
    'cover.svg',
  ]
  const pages = files.map((file) => [
    file === 'apple.html' ? 'index.html' : file,
    readFileSync(new URL('public/' + file, import.meta.url)),
  ])
  return serve(5179, 'Soundings', pages, 'https://embed.music.apple.com')
}

if (import.meta.main) startPlayer()
