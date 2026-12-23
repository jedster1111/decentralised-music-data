import { l } from '@atproto/lex'
import { checkDetails } from '../../../shared/catalogue'
import { recording, release } from '../../../shared/generated/uk/co/jedthompson/music/catalogue'
import { defs } from '../../../shared/generated/uk/co/jedthompson/music/library'
import { getJson } from '../../../shared/http'
import { isCatalogueRecordingUri } from '../../../shared/identifiers'

export function catalogueAddress() {
  if (!import.meta.env.DEV) {
    if (import.meta.env.MODE === 'cluster') return 'https://catalogue.jedthompson.co.uk'
    return
  }
  if (import.meta.env.VITE_CATALOGUE_URL) return String(import.meta.env.VITE_CATALOGUE_URL)
  if (new URLSearchParams(location.search).has('catalogue')) return 'http://127.0.0.1:8787'
}

function request(base: string, route: string, params: Record<string, string>, signal: AbortSignal) {
  const url = new URL(route, base)
  url.search = new URLSearchParams(params).toString()
  return getJson(url, 'Couldn’t read Catalogue', signal)
}

const label = l.string({ minLength: 1, maxLength: 4096 })
const did = l.string({ format: 'did' })
const artist = l.object({ name: label, did })
const credits = l.nullable(l.array(defs.artistCredit, { minLength: 1 }))
const song = l.object({ title: label, artistCredits: credits, sources: l.array(recording.source) })
const track = l.object({
  position: l.integer(),
  uri: l.string({ format: 'at-uri', maxLength: 1278 }),
  recording: l.nullable(song),
})
const edition = l.object({
  uri: l.string(),
  title: label,
  publisher: l.object({ did, name: l.nullable(label) }),
  artistCredits: credits,
  tracks: l.array(track, { minLength: 1 }),
})

function checkArtist({ name, did }: { name: string | null; did: string }) {
  if (name?.trim() === '' || /%(?![0-9a-f]{2})/i.test(did)) throw new Error('Invalid artist')
}

export async function searchArtists(base: string, q: string, signal: AbortSignal) {
  const result = await request(base, '/artists', { q }, signal)
  const artists = l.array(artist).parse(result.artists)
  artists.forEach(checkArtist)
  return artists
}

export async function artistReleases(base: string, did: string, signal: AbortSignal) {
  const result = await request(base, '/artist', { did }, signal)
  const publisher = artist.parse(result.artist)
  checkArtist(publisher)
  if (publisher.did !== did) throw new Error('Unexpected publisher')
  const releases = l.array(l.object({ uri: l.string(), title: label })).parse(result.releases)
  for (const item of releases) {
    checkDetails(item)
    checkReleaseUri(item.uri, did)
  }
  return releases
}

function checkReleaseUri(uri: string, did: string) {
  const prefix = 'at://' + did + '/' + release.$type + '/'
  if (!uri.startsWith(prefix)) throw new Error('Unexpected release publisher')
  release.main.keySchema.parse(uri.slice(prefix.length))
}

export async function releaseDetails(base: string, uri: string, signal: AbortSignal) {
  const result = edition.parse(await request(base, '/release', { uri }, signal))
  checkArtist(result.publisher)
  if (result.uri !== uri) throw new Error('Unexpected release')
  checkReleaseUri(uri, result.publisher.did)
  checkDetails(result)
  result.tracks.forEach(({ position, uri, recording }, index) => {
    if (position !== index + 1 || !isCatalogueRecordingUri(uri)) throw new Error('Invalid track')
    if (recording) checkDetails(recording)
  })
  return result
}

export type Edition = Awaited<ReturnType<typeof releaseDetails>>
