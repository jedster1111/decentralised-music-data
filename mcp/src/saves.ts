import { isDidIdentifier, isValidHandle, parseAtUriString } from '@atproto/syntax'
import { z } from 'zod'
import { recording } from './generated/uk/co/jedthompson/music/catalogue.js'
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

function validTrackId(reference: string) {
  if (!reference.startsWith('at://')) return validCatalogueId(reference)
  const record = parseAtUriString(reference, { type: 'public' })
  if (!record.success) return false
  const { authority, collection, rkey, hash } = record.value
  if (!isDidIdentifier(authority) || /%(?![0-9a-f]{2})/i.test(authority)) return false
  if (!rkey || hash !== undefined) return false
  if (collection === 'example.music.recording') return true
  return collection === recording.$type && recording.main.keySchema.matches(rkey)
}

function validArtist(artist: { name: string; catalogueIds?: string[] }) {
  return artist.name.trim().length > 0 && (artist.catalogueIds ?? []).every(validCatalogueId)
}

function validTitleAndIds(
  item: { title: string; catalogueIds?: string[] },
  check = validCatalogueId,
) {
  return item.title.trim().length > 0 && (item.catalogueIds ?? []).every(check)
}

function validTrackDetails(value: track.Main) {
  if (value.version !== undefined && !value.version.trim()) return false
  return !value.release || validTitleAndIds(value.release)
}

// Only top-level track IDs can refer directly to a recording.
function readable(value: Value) {
  // The Lexicon datetime validator accepts impossible dates such as February 31.
  if (value.savedAt && !calendarDate.safeParse(value.savedAt.slice(0, 10)).success) return false
  if (value.$type === artist.$type) return validArtist(value)
  const check = value.$type === track.$type ? validTrackId : validCatalogueId
  if (!validTitleAndIds(value, check) || !(value.artistCredits ?? []).every(validArtist))
    return false
  return value.$type === release.$type || validTrackDetails(value)
}

export function parseSave(input: unknown, did: string, collection: Collection): Save | undefined {
  const record = envelope.safeParse(input)
  if (!record.success) return

  const { uri, value } = record.data
  const prefix = `at://${did}/${collection.$type}/`
  if (!uri.startsWith(prefix) || !collection.keySchema.matches(uri.slice(prefix.length))) return
  if (collection.matches(value) && readable(value)) return { uri, value }
}
