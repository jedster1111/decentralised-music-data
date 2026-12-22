import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { listings, media, readRecording, releases, save } from './fixtures.js'

export const read = (path) => readFileSync(new URL(path, import.meta.url))
const clips = { studio: read('audio/studio.wav'), remaster: read('audio/remaster.wav') }

// Peak of each slice of the local stereo PCM clip, for the player's progress bar.
function waveform(wav) {
  const samples = new Int16Array(wav.buffer, wav.byteOffset + 44, (wav.length - 44) / 2)
  const bars = Array.from({ length: 80 }, (_, i) => {
    const width = samples.length / 80
    const peak = samples
      .subarray(i * width, (i + 1) * width)
      .reduce((p, n) => Math.max(p, Math.abs(n)), 0)
    const height = Math.round(peak / 1600) + 1
    return 'M' + (4 * i + 1) + ' ' + (18 - height) + 'v' + 2 * height
  })
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 36" preserveAspectRatio="none"><path stroke="black" stroke-width="2.4" d="' +
    bars.join('') +
    '"/></svg>'
  )
}

const assets = new Map([
  ['/style.css', ['text/css', read('public/style.css')]],
  ['/cover.svg', ['image/svg+xml', read('public/cover.svg')]],
  ['/wave.svg', ['image/svg+xml', waveform(clips.studio)]],
  ['/catalogue.js', ['text/javascript', read('public/catalogue.js')]],
  ['/playback.js', ['text/javascript', read('public/playback.js')]],
])
const pages = new Map([
  ['/', ['text/html', read('public/index.html')]],
  ['/player.js', ['text/javascript', read('public/player.js')]],
])

function sendAudio(res, { status, file }, range) {
  if (!file) return res.writeHead(status).end()
  const data = clips[file]
  res.setHeader('Content-Type', 'audio/wav')
  res.setHeader('Accept-Ranges', 'bytes')
  const request = /^bytes=(\d+)-(\d*)$/.exec(range)
  if (!request) return res.end(data)

  const start = Number(request[1])
  const end = Math.min(Number(request[2] || data.length - 1), data.length - 1)
  if (start > end) return res.writeHead(416, { 'Content-Range': 'bytes */' + data.length }).end()
  res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + data.length)
  res.statusCode = 206
  res.end(data.subarray(start, end + 1))
}

export function json(res, value, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(value))
}

export function serveMusic(req, res, { pathname, searchParams }, scenario, app) {
  if (pathname === '/api/releases') return json(res, releases)
  if (pathname === '/api/recording') {
    const uri = searchParams.get('uri')
    const { status, value } = readRecording(uri, scenario)
    return json(res, { uri, value }, status)
  }
  if (pathname.startsWith('/media/')) {
    sendAudio(res, media(pathname, scenario), req.headers.range)
    console.log(req.method, pathname, res.statusCode)
    return
  }
  const page = app.get(pathname) ?? assets.get(pathname)
  if (!page) return res.writeHead(404).end()
  res.setHeader('Content-Type', page[0] + '; charset=utf-8')
  res.end(page[1])
}

export function localServer(handle) {
  return createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'")
    const url = URL.parse(req.url, 'http://127.0.0.1')
    if (!url) return res.writeHead(400).end()
    return handle(req, res, url)
  })
}

export function createDemo() {
  let scenario = 'original'
  return localServer((req, res, url) => {
    const { pathname } = url
    if (pathname === '/api/simulation' && req.method === 'POST') {
      const next = req.headers['x-scenario']
      if (!listings.has(next)) return res.writeHead(400).end()
      scenario = next
      return res.writeHead(204).end()
    }
    if (req.method !== 'GET') return res.writeHead(405).end()
    if (pathname === '/api/simulation') return json(res, scenario)
    if (pathname === '/api/save') return json(res, save)
    serveMusic(req, res, url, scenario, pages)
  })
}

if (import.meta.main) {
  const port = Number(process.env.PORT || 5175)
  createDemo().listen(port, '127.0.0.1', () => {
    console.log('North Pier at http://127.0.0.1:' + port + '/')
  })
}
