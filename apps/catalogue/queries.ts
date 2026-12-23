import type { DatabaseSync } from 'node:sqlite'
import { AtUri } from '@atproto/syntax'
import {
  profile,
  recording,
  release,
} from '../../shared/generated/uk/co/jedthompson/music/catalogue'

export const limits = {
  candidates: 512,
  positions: 512,
  recordBytes: 4 * 1024 * 1024,
  responseBytes: 1024 * 1024,
}

export class QueryLimit extends Error {}

function schemaHas(db: DatabaseSync, name: string) {
  return !!db.prepare('SELECT 1 FROM sqlite_schema WHERE name = ?').get(name)
}

// Each request has a fresh byte allowance. octet_length reads the SQLite
// column size without loading its contents. Only transfer values that fit.
function reader(db: DatabaseSync) {
  let remaining = limits.recordBytes
  const hasAccounts = schemaHas(db, 'accounts')
  const visible = hasAccounts && schemaHas(db, 'visible_records')
  function readFrom(view: 'profiles' | 'records' | 'visible_records') {
    const statement = db.prepare(`
      SELECT CASE WHEN octet_length(value) <= ? THEN value END AS value
      FROM ${view} WHERE uri = ?`)
    return (uri: string) => {
      const row = statement.get(remaining, uri)
      if (!row) return null
      if (typeof row.value !== 'string') throw new QueryLimit()
      remaining -= Buffer.byteLength(row.value)
      return JSON.parse(row.value)
    }
  }
  const record = readFrom(visible ? 'visible_records' : 'records')
  const readProfile = hasAccounts && !visible ? readFrom('profiles') : record
  const names = new Map<string, string | null>()
  function profileName(did: string) {
    if (!names.has(did)) {
      const value = readProfile(`at://${did}/${profile.$type}/self`)
      names.set(did, value ? profile.$parse(value).name : null)
    }
    return names.get(did) ?? null
  }
  return { record, profileName }
}

export function checkIndex(db: DatabaseSync) {
  const read = reader(db)
  read.record('')
  read.profileName('')
}

// Fetch at most one extra key to detect overflow. Avoid filtering account
// activity or tombstones after the index scan, which could hide unbounded work.
function candidates(db: DatabaseSync, range: string, ...params: string[]) {
  const rows = db
    .prepare(`SELECT uri FROM latest ${range} ORDER BY uri LIMIT ?`)
    .all(...params, limits.candidates + 1)
  if (rows.length > limits.candidates) throw new QueryLimit()
  return rows.map(({ uri }) => String(uri))
}

function profileKeys(db: DatabaseSync) {
  const suffix = `/${profile.$type}/self`
  if (schemaHas(db, 'profile_keys'))
    return candidates(
      db,
      `INDEXED BY profile_keys WHERE cid IS NOT NULL AND uri GLOB 'at://*${suffix}'`,
    )
  // Old read-only snapshots have no partial index. Count every key examined.
  return candidates(db, '').filter((uri) => uri.endsWith(suffix))
}

export function findArtists(db: DatabaseSync, query: string) {
  const { profileName } = reader(db)
  const term = query.toLowerCase()
  const include = responseBudget({ artists: [] })
  return profileKeys(db).flatMap((uri) => {
    const did = new AtUri(uri).did
    const name = profileName(did)
    return name?.toLowerCase().includes(term) ? [include({ name, did })] : []
  })
}

export function openArtist(db: DatabaseSync, did: string) {
  const { profileName, record } = reader(db)
  const name = profileName(did)
  if (!name) return null
  const artist = { name, did }
  const include = responseBudget({ artist, releases: [] })
  const prefix = `at://${did}/${release.$type}/`
  const range = schemaHas(db, 'record_keys')
    ? 'INDEXED BY record_keys WHERE cid IS NOT NULL AND uri >= ? AND uri < ?'
    : 'WHERE uri >= ? AND uri < ?'
  const keys = candidates(db, range, prefix, prefix + '\x7f')
  const releases = keys.flatMap((uri) => {
    const value = record(uri)
    return value ? [include({ uri, title: release.$parse(value).title })] : []
  })
  return { artist, releases }
}

function defaultCredits(name: string | null) {
  return name ? [{ name }] : null
}

function recordingLookup(read: ReturnType<typeof reader>) {
  function load(uri: string) {
    const value = read.record(uri)
    if (!value) return null
    const song = recording.$parse(value)
    return {
      title: song.title,
      artistCredits: song.artistCredits ?? defaultCredits(read.profileName(new AtUri(uri).did)),
      sources: song.sources,
    }
  }
  const cache = new Map<string, ReturnType<typeof load>>()
  return (uri: string) => {
    if (!cache.has(uri)) cache.set(uri, load(uri))
    return cache.get(uri) ?? null
  }
}

function bytes(value: unknown) {
  return Buffer.byteLength(JSON.stringify(value))
}

// Count the empty array, then charge each complete item and comma before
// appending it. Repeats share the lookup but still cost wire bytes.
function responseBudget(empty: unknown) {
  let remaining = limits.responseBytes - bytes(empty)
  let comma = 0
  return function include<T>(item: T) {
    remaining -= bytes(item) + comma
    if (remaining < 0) throw new QueryLimit()
    comma = 1
    return item
  }
}

export function openRelease(db: DatabaseSync, uri: string, did: string) {
  const read = reader(db)
  const value = read.record(uri)
  if (!value) return null
  const edition = release.$parse(value)
  if (edition.tracks.length > limits.positions) throw new QueryLimit()
  const name = read.profileName(did)
  const header = {
    uri,
    title: edition.title,
    publisher: { did, name },
    artistCredits: edition.artistCredits ?? defaultCredits(name),
  }
  const include = responseBudget({ ...header, tracks: [] })
  const lookup = recordingLookup(read)
  const tracks = edition.tracks.map((uri, index) =>
    include({ position: index + 1, uri, recording: lookup(uri) }),
  )
  return { ...header, tracks }
}
