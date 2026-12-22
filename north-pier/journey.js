import { releases } from './fixtures.js'
import { json, localServer, read, serveMusic } from './server.js'

const track = 'uk.co.jedthompson.music.library.track'
const prefix = 'at://did:web:listener.example/' + track + '/'

function listenerAddress(uri) {
  if (typeof uri !== 'string' || !uri.startsWith(prefix)) return false
  return /^[234567abcdefghij][234567abcdefghijklmnopqrstuvwxyz]{12}$/.test(uri.slice(prefix.length))
}

function validCredits(credits) {
  if (!Array.isArray(credits) || !credits.length) return false
  return credits.every((credit) => {
    if (typeof credit?.name !== 'string' || !credit.name.trim()) return false
    if (credit.joinPhrase !== undefined && typeof credit.joinPhrase !== 'string') return false
    const ids = credit.catalogueIds
    return ids === undefined || (Array.isArray(ids) && ids.every((id) => typeof id === 'string'))
  })
}

// A small, in-memory repository for this demo's track saves. Keep the posted
// record intact. Only a new listener address and recording can be added.
function validSave({ uri, value }) {
  if (!listenerAddress(uri) || value?.$type !== track) return false
  if (typeof value.title !== 'string' || !value.title.trim() || !validCredits(value.artistCredits))
    return false
  if (!Array.isArray(value.catalogueIds) || value.catalogueIds.length !== 1) return false
  if (new Date(value.savedAt).toISOString() !== value.savedAt) return false
  return releases.some(
    (release) =>
      release.title === value.release?.title && release.tracks.includes(value.catalogueIds[0]),
  )
}

function addTrack(saves, record) {
  if (!validSave(record)) return 400
  const id = record.value.catalogueIds[0]
  if (saves.some(({ uri, value }) => record.uri === uri || value.catalogueIds.includes(id)))
    return 409
  saves.push(record)
  return 201
}

function changeBand(band, change) {
  if (['original', 'replacement', 'withdrawn'].includes(change.scenario)) {
    band.scenario = change.scenario
  } else if (typeof change.outage === 'boolean') {
    band.outage = change.outage
  } else return 400
  return 204
}

async function write(req, path, saves, band) {
  if (req.headers['content-type'] !== 'application/json') return 415
  let body = ''
  req.setEncoding('utf8')
  for await (const chunk of req) {
    body += chunk
    if (body.length > 16384) return 413
  }
  const data = JSON.parse(body)
  if (path === '/api/library') return addTrack(saves, data)
  if (path === '/api/simulation') return changeBand(band, data)
  if (path === '/api/reset') {
    saves.length = 0
    band.scenario = 'original'
    band.outage = false
    return 204
  }
  return 404
}

export function createJourney(manager = []) {
  const pages = new Map([
    ...manager,
    ['/player', ['text/html', read('public/library.html')]],
    ['/library.js', ['text/javascript', read('public/library.js')]],
  ])
  const saves = []
  const band = { scenario: 'original', outage: false }
  return localServer(async (req, res, url) => {
    const { pathname } = url
    if (req.method === 'POST') {
      const status = await write(req, pathname, saves, band).catch(() => 400)
      return res.writeHead(status).end()
    }
    if (req.method !== 'GET') return res.writeHead(405).end()
    if (pathname === '/api/library') return json(res, saves)
    if (pathname === '/api/simulation') return json(res, band)
    if (band.outage && ['/api/releases', '/api/recording'].includes(pathname))
      return res.writeHead(503).end()
    serveMusic(req, res, url, band.scenario, pages)
  })
}
