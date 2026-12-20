import { artist, release, track, type defs } from './generated/uk/co/jedthompson/music/library'
import { parseCatalogueId } from './catalogue'

export const collections = { artist, release, track }
export type ArtistCredit = defs.ArtistCredit
type RecordValue = artist.Main | release.Main | track.Main
export type Save = { key: string; value: RecordValue; source?: { uri: string; cid: string } }

export function readSave(collection: string, rkey: string, raw: unknown): Save {
  const schema = Object.entries(collections).find(([name]) => name === collection)?.[1]
  if (!schema) throw new Error('Unknown collection ' + collection)
  schema.main.keySchema.parse(rkey)
  const value = schema.$parse(raw)
  value.catalogueIds?.forEach(parseCatalogueId)
  if (value.$type !== artist.$type) {
    for (const credit of value.artistCredits ?? []) {
      if (!credit.name.trim()) throw new Error('Missing credited name')
      credit.catalogueIds?.forEach(parseCatalogueId)
    }
  }
  return { key: value.$type + '/' + rkey, value }
}

export function formatCredits(credits?: ArtistCredit[]) {
  return credits
    ?.map(
      ({ name, joinPhrase }, index) =>
        name + (joinPhrase ?? (index < credits.length - 1 ? ', ' : '')),
    )
    .join('')
}

export function describe(value: RecordValue) {
  return value.$type === artist.$type
    ? { title: value.name, credit: undefined }
    : { title: value.title, credit: formatCredits(value.artistCredits) }
}

export function search(saves: Save[], query: string) {
  const term = query.trim().toLowerCase()
  return saves.filter(({ value }) => {
    const { title, credit } = describe(value)
    return [title, credit].some((text) => text?.toLowerCase().includes(term))
  })
}
