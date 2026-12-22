import { appleSong } from './catalogue.js'

export const listener = 'did:plc:jjo5byrotxycqwottwh2tlfd'
export const artist = 'did:plc:ghxhnq7kuk2yazw23k3tnoau'
const track = 'uk.co.jedthompson.music.library.track'
const recording = 'uk.co.jedthompson.music.catalogue.recording'
const trackPrefix = 'at://' + listener + '/' + track + '/'
const recordingPrefix = 'at://' + artist + '/' + recording + '/'
const tid = /^[234567abcdefghij][234567abcdefghijklmnopqrstuvwxyz]{12}$/

async function get(url) {
  const response = await fetch(url, {
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  return response.json()
}

// Resolve each test DID afresh. Only the two repositories can choose a PDS.
async function endpoint(did, method, params) {
  const doc = await get('https://plc.directory/' + did)
  const pds = doc.service.find(
    (service) => service.id === '#atproto_pds' && service.type === 'AtprotoPersonalDataServer',
  )
  const url = new URL(pds.serviceEndpoint)
  if (doc.id !== did || url.protocol !== 'https:' || url.href !== url.origin + '/')
    throw new Error('Invalid repository identity')
  url.pathname = '/xrpc/com.atproto.repo.' + method
  url.search = new URLSearchParams({ repo: did, ...params })
  return url
}

function text(value) {
  return typeof value === 'string' && value.trim().length > 0
}

function credits(value) {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (credit) =>
        text(credit?.name) &&
        (credit.joinPhrase === undefined || typeof credit.joinPhrase === 'string'),
    )
  )
}

function readable({ uri, value } = {}) {
  return (
    typeof uri === 'string' &&
    uri.startsWith(trackPrefix) &&
    tid.test(uri.slice(trackPrefix.length)) &&
    value?.$type === track &&
    text(value.title) &&
    (value.artistCredits === undefined || credits(value.artistCredits)) &&
    (value.release === undefined || text(value.release?.title))
  )
}

export async function readLibrary() {
  const url = await endpoint(listener, 'listRecords', { collection: track, limit: '100' })
  const saves = new Map()
  const cursors = new Set()
  let skipped = 0
  while (true) {
    const { records, cursor } = await get(url)
    if (!Array.isArray(records)) throw new Error('Missing tracks')
    for (const save of records) {
      if (save && readable(save) && !saves.has(save.uri)) saves.set(save.uri, save)
      else skipped++
    }
    if (cursor === undefined) return { saves: [...saves.values()], skipped }
    if (!text(cursor) || cursors.has(cursor)) throw new Error('Invalid cursor')
    cursors.add(cursor)
    url.searchParams.set('cursor', cursor)
  }
}

export function recordingAddress({ catalogueIds }) {
  if (!Array.isArray(catalogueIds)) return
  return catalogueIds.find(
    (id) =>
      typeof id === 'string' &&
      id.startsWith(recordingPrefix) &&
      tid.test(id.slice(recordingPrefix.length)),
  )
}

export async function readSource(value) {
  const uri = recordingAddress(value)
  if (!uri) return { message: 'This save has no recording link for the test publisher.' }
  const url = await endpoint(artist, 'getRecord', {
    collection: recording,
    rkey: uri.slice(recordingPrefix.length),
  })
  const record = await get(url)
  const song = record.value
  if (
    record.uri !== uri ||
    song?.$type !== recording ||
    !text(song.title) ||
    (song.artistCredits !== undefined && !credits(song.artistCredits)) ||
    !Array.isArray(song.sources)
  )
    throw new Error('Unexpected recording')
  for (const source of song.sources) {
    const apple = appleSong(source?.url)
    if (apple) return { record, apple }
  }
  const message = song.sources.length
    ? 'No supported Apple Music song link on this recording.'
    : 'The publisher lists no current sources for this recording.'
  return { record, message }
}
