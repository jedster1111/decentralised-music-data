import { profile, recording, release } from './generated/uk/co/jedthompson/music/catalogue'
import { getJson, isObject } from './http'
import { isCatalogueRecordingUri } from './identifiers'
import { validateCredit, type ArtistCredit } from './credits'
import { resolveIdentity, type Identity } from './identity'
import { listPages } from './listPages'

export const publisher = {
  handle: 'thetidetables.bsky.social',
  did: 'did:plc:ghxhnq7kuk2yazw23k3tnoau',
}

const prefix = 'at://' + publisher.did + '/'
export const recordingPrefix = prefix + recording.$type + '/'

export function isPublisherRecording(uri: string) {
  return uri.startsWith(recordingPrefix) && isCatalogueRecordingUri(uri)
}

function publicRecord(raw: unknown, uri: string) {
  if (!isObject(raw) || raw.uri !== uri || typeof raw.cid !== 'string' || !raw.cid.trim())
    throw new Error('Unexpected catalogue record')
  return { uri, value: raw.value, cid: raw.cid }
}

async function readRecord(pds: string, collection: string, rkey: string, signal: AbortSignal) {
  const url = new URL('/xrpc/com.atproto.repo.getRecord', pds)
  url.search = new URLSearchParams({ repo: publisher.did, collection, rkey }).toString()
  const record = await getJson(url, 'Couldn’t load ' + collection, signal)
  return publicRecord(record, prefix + collection + '/' + rkey)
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

export function checkDetails<T extends { title: string; artistCredits?: ArtistCredit[] | null }>(
  value: T,
) {
  if (!value.title.trim()) throw new Error('Missing title')
  value.artistCredits?.forEach(validateCredit)
  return value
}

function parseRecording({ uri, value, cid }: ReturnType<typeof publicRecord>) {
  if (!isPublisherRecording(uri)) throw new Error('Unexpected publisher recording')
  return { uri, cid, song: checkDetails(recording.$parse(value)) }
}

export type Recording = ReturnType<typeof parseRecording>

async function readRecording(pds: string, uri: string, signal: AbortSignal) {
  if (!isPublisherRecording(uri)) throw new Error('Unexpected publisher recording')
  return parseRecording(
    await readRecord(pds, recording.$type, uri.slice(recordingPrefix.length), signal),
  )
}

export async function loadRecording(uri: string, signal: AbortSignal) {
  const { pds } = await resolveIdentity(publisher.did, signal)
  return readRecording(pds, uri, signal)
}

export function singleRecordingKey(tracks: string[]) {
  if (tracks.length !== 1 || !isPublisherRecording(tracks[0]))
    throw new Error('Expected one recording by the test publisher')
  return tracks[0].slice(recordingPrefix.length)
}

function resolveSingle(key: string, single: release.Main, entry: Recording, artist?: Profile) {
  const defaults: ArtistCredit[] | undefined = artist && [{ name: artist.value.name }]
  return {
    ...entry,
    key,
    single,
    releaseCredits: single.artistCredits ?? defaults,
    recordingCredits: entry.song.artistCredits ?? defaults,
  }
}

export type Single = ReturnType<typeof resolveSingle>

export async function readSingle(signal: AbortSignal, key: string) {
  release.main.keySchema.parse(key)
  const { pds } = await resolveIdentity(publisher.did, signal)
  const single = checkDetails(
    release.$parse((await readRecord(pds, release.$type, key, signal)).value),
  )
  singleRecordingKey(single.tracks)
  const entry = await readRecording(pds, single.tracks[0], signal)
  const artist =
    single.artistCredits && entry.song.artistCredits
      ? undefined
      : await readProfile(pds, signal).catch(() => undefined)
  signal.throwIfAborted()
  return resolveSingle(key, single, entry, artist)
}

// One bad record must not hide the rest of the catalogue.
async function list<T>(
  identity: Identity,
  collection: string,
  parse: (record: ReturnType<typeof publicRecord>) => T,
  signal: AbortSignal,
) {
  const records = new Map<string, T>()
  let skipped = 0
  for await (const page of listPages(identity, collection, signal)) {
    for (const raw of page) {
      try {
        if (!isObject(raw) || typeof raw.uri !== 'string' || records.has(raw.uri))
          throw new Error('Invalid address')
        const record = publicRecord(raw, raw.uri)
        records.set(record.uri, parse(record))
      } catch {
        skipped++
      }
    }
  }
  return { records, skipped }
}

function parseRelease({ uri, value }: ReturnType<typeof publicRecord>) {
  const start = prefix + release.$type + '/'
  if (!uri.startsWith(start)) throw new Error('Unexpected release address')
  const key = release.main.keySchema.parse(uri.slice(start.length))
  const single = checkDetails(release.$parse(value))
  singleRecordingKey(single.tracks)
  return { key, single }
}

export async function loadCatalogue(signal: AbortSignal) {
  const identity = await resolveIdentity(publisher.did, signal)
  const [artist, songs, releases] = await Promise.all([
    readProfile(identity.pds, signal).catch(() => undefined),
    list(identity, recording.$type, parseRecording, signal),
    list(identity, release.$type, parseRelease, signal),
  ])
  signal.throwIfAborted()
  const singles: Single[] = []
  for (const { key, single } of releases.records.values()) {
    const entry = songs.records.get(single.tracks[0])
    if (entry) singles.push(resolveSingle(key, single, entry, artist))
  }
  const skipped = songs.skipped + releases.skipped + releases.records.size - singles.length
  return { artist, recordings: [...songs.records.values()], singles, skipped }
}
