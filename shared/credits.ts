import type { defs } from './generated/uk/co/jedthompson/music/library.ts'
import { parseCatalogueId } from './identifiers.ts'
export type ArtistCredit = defs.ArtistCredit

export function formatCredits(credits?: ArtistCredit[]) {
  return credits
    ?.map(
      ({ name, joinPhrase }, index) =>
        name + (joinPhrase ?? (index < credits.length - 1 ? ', ' : '')),
    )
    .join('')
}

export function validateCredit(credit: ArtistCredit) {
  if (!credit.name.trim()) throw new Error('Missing credited name')
  credit.catalogueIds?.forEach(parseCatalogueId)
}
