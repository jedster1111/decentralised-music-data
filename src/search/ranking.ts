import { collections, type RecordValue } from '../library/library'
import { formatCredits } from '../library/display'
import type { Match } from './musicbrainz'

const normalize = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()

function titleKey(title: string) {
  // Compare words without changing the query, displayed title or preview.
  const words = normalize(title.replace(/['’]/gu, '').replace(/\p{P}+/gu, ' '))
  return words || normalize(title)
}

function matchesArtist(value: RecordValue, wanted: string) {
  if (!wanted) return true
  if (value.$type === collections.artist.$type) return normalize(value.name) === wanted
  return (
    normalize(formatCredits(value.artistCredits) ?? '') === wanted ||
    !!value.artistCredits?.some(({ name }) => normalize(name) === wanted)
  )
}

export function rankMatches<T extends Match>(matches: readonly T[], title: string, artist: string) {
  const wantedTitle = titleKey(title)
  const wantedArtist = normalize(artist)
  // Stable ties keep the catalogue order. Only rank the submitted search, never edits in progress.
  return matches
    .map((match) => ({
      match,
      title:
        match.value.$type !== collections.artist.$type &&
        titleKey(match.value.title) === wantedTitle,
      artist: matchesArtist(match.value, wantedArtist),
    }))
    .sort(
      (a, b) =>
        Number(b.title) - Number(a.title) ||
        Number(b.artist) - Number(a.artist) ||
        compareVersions(a.match, b.match) ||
        b.match.score - a.match.score,
    )
    .map((item) => item.match)
}

function compareVersions(a: Match, b: Match) {
  if (!('alternateVersion' in a && 'alternateVersion' in b)) return 0
  return Number(a.alternateVersion) - Number(b.alternateVersion) || b.appearances - a.appearances
}
