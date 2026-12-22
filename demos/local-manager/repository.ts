import { TID } from '@atproto/common-web'
import { lexEquals } from '@atproto/lex'
import { isRecordingUri } from '../../shared/identifiers'
import {
  collections,
  readRepositorySave,
  type ArtistCredit,
  type Save,
} from '../../apps/player/library/library'
import { indexSaves } from '../../apps/player/library/membership'

export type Recording = { uri: string; title: string; artistCredits: ArtistCredit[] }
type Tracklist = { title: string; tracks: string[] }
export type Release = { title: string; tracks: Recording[] }
export type LocalSave = Save & { uri: string }

const listener = 'at://did:web:listener.example/'
const tracks = listener + collections.track.$type + '/'

async function get(path: string) {
  const response = await fetch(path)
  if (!response.ok) throw new Error('Could not read ' + path)
  return response.json()
}

function post(path: string, data: object) {
  return fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
}

async function readRecording(uri: string): Promise<Recording> {
  if (!isRecordingUri(uri)) throw new Error('Invalid recording address')
  const record = await get('/api/recording?uri=' + encodeURIComponent(uri))
  if (record.uri !== uri || !record.value?.title?.trim()) throw new Error('Unexpected recording')
  // The band's credits can also contain artist DIDs. Copy only library fields.
  const artistCredits = record.value.artistCredits.map(
    ({ name, joinPhrase, catalogueIds }: ArtistCredit) => ({
      name,
      ...(joinPhrase !== undefined && { joinPhrase }),
      ...(catalogueIds && { catalogueIds }),
    }),
  )
  return { uri, title: record.value.title, artistCredits }
}

export async function readReleases(): Promise<Release[]> {
  const releases: Tracklist[] = await get('/api/releases')
  const uris = new Set(releases.flatMap((release) => release.tracks))
  const recordings = new Map(
    await Promise.all([...uris].map(async (uri) => [uri, await readRecording(uri)] as const)),
  )
  return releases.map(({ title, tracks }) => ({
    title,
    tracks: tracks.map((uri) => recordings.get(uri)!),
  }))
}

function parseSave({ uri, value }: { uri: string; value: unknown }): LocalSave {
  if (!uri.startsWith(tracks)) throw new Error('Unexpected listener record')
  return { uri, ...readRepositorySave('track', uri.slice(tracks.length), value) }
}

export async function readLibrary(): Promise<LocalSave[]> {
  return (await get('/api/library')).map(parseSave)
}

export async function saveTrack(recording: Recording, release: string) {
  const before = await readLibrary()
  if (indexSaves('track', before).has(recording.uri)) return before
  const { uri, value } = parseSave({
    uri: tracks + TID.nextStr(),
    value: {
      $type: collections.track.$type,
      title: recording.title,
      artistCredits: recording.artistCredits,
      release: { title: release },
      catalogueIds: [recording.uri],
      savedAt: new Date().toISOString(),
    },
  })
  const response = await post('/api/library', { uri, value })
  if (!response.ok && response.status !== 409) throw new Error('Write failed')
  const after = await readLibrary()
  if (response.status === 409 && indexSaves('track', after).has(recording.uri)) return after
  if (!after.some((save) => save.uri === uri && lexEquals(save.value, value)))
    throw new Error('Could not verify the saved track')
  return after
}

export async function resetDemo() {
  const response = await post('/api/reset', {})
  if (!response.ok) throw new Error('Could not reset the demo')
}
