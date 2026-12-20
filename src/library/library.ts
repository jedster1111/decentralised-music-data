import { artist, release, track, type defs } from '../generated/uk/co/jedthompson/music/library'
import { parseCatalogueId } from './catalogue'

export const collections = { artist, release, track }
export type ArtistCredit = defs.ArtistCredit
export type Track = track.Main
type RecordValue = artist.Main | release.Main | track.Main
export type Save = { key: string; value: RecordValue; source?: { uri: string; cid: string } }

export function readSave(collection: string, rkey: string, raw: unknown): Save {
  const schema = Object.entries(collections).find(([name]) => name === collection)?.[1]
  if (!schema) throw new Error('Unknown collection ' + collection)
  schema.main.keySchema.parse(rkey)
  const value = schema.$parse(raw)
  value.catalogueIds?.forEach(parseCatalogueId)
  if (value.$type === track.$type) validateTrackDetails(value)
  if (value.$type !== artist.$type) value.artistCredits?.forEach(validateCredit)
  return { key: value.$type + '/' + rkey, value }
}

function validateTrackDetails(value: Track) {
  if (value.version !== undefined && !value.version.trim()) throw new Error('Blank version')
  if (value.release && !value.release.title.trim()) throw new Error('Blank release title')
  value.release?.catalogueIds?.forEach(parseCatalogueId)
}

function validateCredit(credit: ArtistCredit) {
  if (!credit.name.trim()) throw new Error('Missing credited name')
  credit.catalogueIds?.forEach(parseCatalogueId)
}

export function formatCredits(credits?: ArtistCredit[]) {
  return credits
    ?.map(
      ({ name, joinPhrase }, index) =>
        name + (joinPhrase ?? (index < credits.length - 1 ? ', ' : '')),
    )
    .join('')
}

export function formatDuration(ms?: number) {
  if (!ms) return undefined
  const seconds = Math.round(ms / 1000)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

export function describe(value: RecordValue) {
  if (value.$type === artist.$type) return { title: value.name }
  const details =
    value.$type === track.$type
      ? [value.version, value.release?.title, formatDuration(value.durationMs)]
          .filter(Boolean)
          .join(' · ')
      : undefined
  return { title: value.title, credit: formatCredits(value.artistCredits), details }
}

export function search(saves: Save[], query: string) {
  const term = query.trim().toLowerCase()
  return saves.filter(({ value }) => {
    const { title, credit, details } = describe(value)
    return [title, credit, details].some((text) => text?.toLowerCase().includes(term))
  })
}
