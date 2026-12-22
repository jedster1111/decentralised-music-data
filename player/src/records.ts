import { isValidHandle, parseAtUriString } from '@atproto/syntax'
import { recording } from './generated/uk/co/jedthompson/music/catalogue'
import { artist, release, track, type defs } from './generated/uk/co/jedthompson/music/library'

export type Track = track.Main
export type Item = Track | release.Main | artist.Main
export type Save<T extends Item = Item> = { uri: string; value: T }
export const schemas = { Tracks: track, Releases: release, Artists: artist }

export function credits(names?: defs.ArtistCredit[]) {
  return (
    names
      ?.map(
        ({ name, joinPhrase }, index) =>
          name + (joinPhrase ?? (index + 1 === names.length ? '' : ', ')),
      )
      .join('') ?? ''
  )
}

const mbPrefix = 'musicbrainz.org:'
export function recordingId(value: Track) {
  return value.catalogueIds?.find((id) => id.startsWith(mbPrefix))?.slice(mbPrefix.length)
}

function validId(id: string) {
  const separator = id.indexOf(':')
  const domain = id.slice(0, separator)
  const suffix = id.slice(separator + 1)
  if (separator < 1 || domain !== domain.toLowerCase() || !isValidHandle(domain)) return false
  if (domain === 'musicbrainz.org')
    return /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(suffix)
  return suffix.trim().length > 0 && new TextEncoder().encode(suffix).length <= 1024
}

export function isRecordingUri(id: string) {
  if (!id.startsWith('at://did:')) return false
  const record = parseAtUriString(id, { type: 'public' })
  if (!record.success || /%(?![a-f0-9]{2})/i.test(record.value.authority)) return false
  const { collection, rkey, hash } = record.value
  if (!rkey || hash !== undefined) return false
  if (collection === 'example.music.recording') return true
  return collection === recording.$type && recording.main.keySchema.matches(rkey)
}

function validTrackId(id: string) {
  return isRecordingUri(id) || validId(id)
}

function validIds(item: { catalogueIds?: string[] }, check = validId) {
  return item.catalogueIds?.every(check) ?? true
}

function validDate(date: string) {
  const day = date.slice(0, 10)
  const parsed = new Date(day + 'T00:00:00Z')
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().startsWith(day + 'T')
}

function validTrackDetails({ version, release }: Track) {
  if (version !== undefined && !version.trim()) return false
  return !release || Boolean(release.title.trim() && validIds(release))
}

// The draft also requires nonblank text, calendar dates and catalogue-specific IDs.
export function readable(item: Item) {
  const check = item.$type === track.$type ? validTrackId : validId
  if (!validIds(item, check) || (item.savedAt && !validDate(item.savedAt))) return false
  if (item.$type === artist.$type) return Boolean(item.name.trim())
  if (!item.title.trim()) return false
  if (item.artistCredits?.some((person) => !person.name.trim() || !validIds(person))) return false
  return item.$type !== track.$type || validTrackDetails(item)
}
