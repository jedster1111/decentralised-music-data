import { isValidHandle } from '@atproto/syntax'
import { z } from 'zod'
import { artist, release, track } from './generated/uk/co/jedthompson/music/library.js'

export type Collection = typeof artist.main | typeof release.main | typeof track.main
type Value = artist.Main | release.Main | track.Main
export type Save = { uri: string; value: Value }

const envelope = z.object({ uri: z.string(), value: z.unknown() })
const calendarDate = z.iso.date()
const musicBrainzId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

function validCatalogueId(reference: string) {
  const separator = reference.indexOf(':')
  if (separator === -1) return false

  const domain = reference.slice(0, separator)
  const id = reference.slice(separator + 1)
  if (domain !== domain.toLowerCase() || !isValidHandle(domain)) return false
  if (domain === 'musicbrainz.org') return musicBrainzId.test(id)
  return id.trim().length > 0 && Buffer.byteLength(id) <= 1024
}

function validArtist(artist: { name: string; catalogueIds?: string[] }) {
  return artist.name.trim().length > 0 && (artist.catalogueIds ?? []).every(validCatalogueId)
}

function validTitleAndIds(item: { title: string; catalogueIds?: string[] }) {
  return item.title.trim().length > 0 && (item.catalogueIds ?? []).every(validCatalogueId)
}

function validTrackDetails(value: track.Main) {
  if (value.version !== undefined && !value.version.trim()) return false
  return !value.release || validTitleAndIds(value.release)
}

// The draft adds nonblank text and catalogue rules beyond the Lexicon.
function followsDraft(value: Value) {
  // The Lexicon datetime validator accepts impossible dates such as February 31.
  if (value.savedAt && !calendarDate.safeParse(value.savedAt.slice(0, 10)).success) return false
  if (value.$type === artist.$type) return validArtist(value)
  if (!validTitleAndIds(value) || !(value.artistCredits ?? []).every(validArtist)) return false
  return value.$type === release.$type || validTrackDetails(value)
}

export function parseSave(input: unknown, did: string, collection: Collection): Save | undefined {
  const record = envelope.safeParse(input)
  if (!record.success) return

  const { uri, value } = record.data
  const prefix = `at://${did}/${collection.$type}/`
  if (!uri.startsWith(prefix) || !collection.keySchema.matches(uri.slice(prefix.length))) return
  if (collection.matches(value) && followsDraft(value)) return { uri, value }
}
