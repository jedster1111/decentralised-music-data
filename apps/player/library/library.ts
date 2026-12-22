import { validateCredit } from '../../../shared/credits.ts'
import {
  artist,
  release,
  track,
  type defs,
} from '../../../shared/generated/uk/co/jedthompson/music/library.ts'
import {
  isRecordingUri,
  isTrialRecordingUri,
  parseCatalogueId,
} from '../../../shared/identifiers.ts'

export const collections = { artist, release, track }
export type ArtistCredit = defs.ArtistCredit
export type Track = track.Main
export type ManagedCollection = keyof typeof collections
export type Release = release.Main
export type Artist = artist.Main
export type RecordValue = Artist | Track | Release
export type Save = { key: string; value: RecordValue; source?: { uri: string; cid: string } }

export function hasTrialRecordingUri(value: RecordValue) {
  return value.catalogueIds?.some(isTrialRecordingUri) ?? false
}

// The local trial collection remains readable but cannot be written publicly.
export function readSave(collection: string, rkey: string, raw: unknown): Save {
  const save = readRepositorySave(collection, rkey, raw)
  if (hasTrialRecordingUri(save.value)) throw new Error('Trial recording AT URIs are read-only')
  return save
}

export function readRepositorySave(collection: string, rkey: string, raw: unknown): Save {
  const schema = Object.entries(collections).find(([name]) => name === collection)?.[1]
  if (!schema) throw new Error('Unknown collection ' + collection)
  schema.main.keySchema.parse(rkey)
  const value = schema.$parse(raw)
  const label = value.$type === artist.$type ? value.name : value.title
  if (!label.trim()) throw new Error('Blank title or artist name')
  if (value.savedAt) validateSaveDate(value.savedAt)
  if (value.$type === track.$type) validateTrackDetails(value)
  else value.catalogueIds?.forEach(parseCatalogueId)
  if (value.$type !== artist.$type) value.artistCredits?.forEach(validateCredit)
  return { key: value.$type + '/' + rkey, value }
}

function validateTrackDetails(value: Track) {
  for (const id of value.catalogueIds ?? []) {
    if (!isRecordingUri(id)) parseCatalogueId(id)
  }
  if (value.version !== undefined && !value.version.trim()) throw new Error('Blank version')
  if (value.release && !value.release.title.trim()) throw new Error('Blank release title')
  value.release?.catalogueIds?.forEach(parseCatalogueId)
}

function validateSaveDate(date: string) {
  // Check the original calendar day independently of its timezone offset.
  const day = date.slice(0, 10)
  const parsed = new Date(day + 'T00:00:00Z')
  if (!Number.isFinite(parsed.valueOf()) || !parsed.toISOString().startsWith(day + 'T'))
    throw new Error('Invalid save date')
}
