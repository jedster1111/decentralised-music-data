import type { DatabaseSync } from 'node:sqlite'
import { AtUri } from '@atproto/syntax'
import {
  profile,
  recording,
  release,
} from '../../shared/generated/uk/co/jedthompson/music/catalogue'
import { getRecord } from './index'

function matchingRecords(db: DatabaseSync, pattern: string) {
  return db
    .prepare('SELECT uri, value FROM records WHERE uri GLOB ? ORDER BY uri')
    .all(pattern)
    .map(({ uri, value }) => ({ uri: String(uri), value: JSON.parse(String(value)) }))
}

export function findArtists(db: DatabaseSync, query: string) {
  const term = query.toLowerCase()
  return matchingRecords(db, `at://*/${profile.$type}/self`)
    .map(({ uri, value }) => ({ name: profile.$parse(value).name, did: new AtUri(uri).did }))
    .filter(({ name }) => name.toLowerCase().includes(term))
}

function profileName(db: DatabaseSync, did: string) {
  const entry = getRecord(db, `at://${did}/${profile.$type}/self`)
  return entry ? profile.$parse(entry.value).name : null
}

export function openArtist(db: DatabaseSync, did: string) {
  const name = profileName(db, did)
  if (!name) return null
  const releases = matchingRecords(db, `at://${did}/${release.$type}/*`).map(({ uri, value }) => ({
    uri,
    title: release.$parse(value).title,
  }))
  return { artist: { name, did }, releases }
}

function defaultCredits(name: string | null) {
  return name ? [{ name }] : null
}

function openRecording(db: DatabaseSync, uri: string) {
  const entry = getRecord(db, uri)
  if (!entry) return null
  const song = recording.$parse(entry.value)
  return {
    title: song.title,
    artistCredits: song.artistCredits ?? defaultCredits(profileName(db, new AtUri(uri).did)),
    sources: song.sources,
  }
}

export function openRelease(db: DatabaseSync, uri: string, did: string) {
  const entry = getRecord(db, uri)
  if (!entry) return null
  const edition = release.$parse(entry.value)
  const name = profileName(db, did)
  return {
    uri,
    title: edition.title,
    publisher: { did, name },
    artistCredits: edition.artistCredits ?? defaultCredits(name),
    tracks: edition.tracks.map((uri, index) => ({
      position: index + 1,
      uri,
      recording: openRecording(db, uri),
    })),
  }
}
