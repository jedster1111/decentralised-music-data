import { profile, recording, release } from '../generated/uk/co/jedthompson/music/catalogue'
import { getJson } from '../http'
import { isCatalogueRecordingUri } from '../library/catalogue'
import { collections, validateCredit, type ArtistCredit } from '../library/library'
import { resolveIdentity } from '../reader/identity'

export const publisher = {
  handle: 'thetidetables.bsky.social',
  did: 'did:plc:ghxhnq7kuk2yazw23k3tnoau',
}
export const releaseKey = '3n5byzkyd4l2i'
export const northPierKey = '3n5c54naqvl2l'

async function readRecord(pds: string, collection: string, rkey: string, signal: AbortSignal) {
  const url = new URL('/xrpc/com.atproto.repo.getRecord', pds)
  url.search = new URLSearchParams({ repo: publisher.did, collection, rkey }).toString()
  const record = await getJson(url, 'Couldn’t load ' + collection, signal)
  const uri = 'at://' + publisher.did + '/' + collection + '/' + rkey
  if (record.uri !== uri || typeof record.cid !== 'string' || !record.cid)
    throw new Error('Unexpected catalogue record')
  return { value: record.value, cid: record.cid }
}

async function readProfile(pds: string, signal: AbortSignal) {
  const { value, cid } = await readRecord(pds, profile.$type, 'self', signal)
  const artist = profile.$parse(value)
  if (!artist.name.trim()) throw new Error('Missing artist name')
  return { value: artist, cid }
}

export async function loadProfile(signal: AbortSignal) {
  const { pds } = await resolveIdentity(publisher.did, signal)
  return readProfile(pds, signal)
}

export type Profile = Awaited<ReturnType<typeof loadProfile>>

export function singleRecordingKey(tracks: string[]) {
  const [uri] = tracks
  if (
    tracks.length !== 1 ||
    !isCatalogueRecordingUri(uri) ||
    !uri.startsWith('at://' + publisher.did + '/')
  )
    throw new Error('Expected one recording by the test publisher')
  return uri.slice(uri.lastIndexOf('/') + 1)
}

export async function readSingle(signal: AbortSignal, key = releaseKey) {
  const { pds } = await resolveIdentity(publisher.did, signal)
  const single = release.$parse((await readRecord(pds, release.$type, key, signal)).value)
  const songKey = singleRecordingKey(single.tracks)
  const song = recording.$parse((await readRecord(pds, recording.$type, songKey, signal)).value)
  for (const entry of [single, song]) {
    if (!entry.title.trim()) throw new Error('Missing title')
    entry.artistCredits?.forEach(validateCredit)
  }
  // An unavailable profile must not hide an explicit recording credit.
  const artist =
    single.artistCredits && song.artistCredits
      ? undefined
      : await readProfile(pds, signal).catch(() => undefined)
  signal.throwIfAborted()
  const defaults: ArtistCredit[] | undefined = artist && [{ name: artist.value.name }]
  return {
    single,
    uri: single.tracks[0],
    song,
    releaseCredits: single.artistCredits ?? defaults,
    recordingCredits: song.artistCredits ?? defaults,
  }
}

export type Single = Awaited<ReturnType<typeof readSingle>>

export function trackFromSingle({ single, uri, song, recordingCredits }: Single) {
  if (!recordingCredits) throw new Error('The artist profile is unavailable.')
  // Copy display details only. The publisher controls the sources.
  const value = collections.track.$build({
    title: song.title,
    artistCredits: recordingCredits.map(({ name, joinPhrase, catalogueIds }) => ({
      name,
      ...(joinPhrase !== undefined && { joinPhrase }),
      ...(catalogueIds && { catalogueIds }),
    })),
    catalogueIds: [uri],
    release: { title: single.title },
  })
  return { id: uri, value }
}
