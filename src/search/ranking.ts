import { formatCredits } from '../library/display'
import type { RecordingMatch } from './musicbrainz'

const normalize = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()

function titleKey(title: string) {
  // Compare words without changing the query, displayed title or preview.
  const words = normalize(title.replace(/['’]/gu, '').replace(/\p{P}+/gu, ' '))
  return words || normalize(title)
}

export function rankRecordings(matches: readonly RecordingMatch[], title: string, artist: string) {
  const wantedTitle = titleKey(title)
  const wantedArtist = normalize(artist)
  // Stable ties keep the catalogue order. Only rank the submitted search, never edits in progress.
  return matches
    .map((match) => ({
      match,
      title: titleKey(match.value.title) === wantedTitle,
      artist:
        !wantedArtist ||
        normalize(formatCredits(match.value.artistCredits) ?? '') === wantedArtist ||
        !!match.value.artistCredits?.some(({ name }) => normalize(name) === wantedArtist),
    }))
    .sort(
      (a, b) =>
        Number(b.title) - Number(a.title) ||
        Number(b.artist) - Number(a.artist) ||
        Number(a.match.alternateVersion) - Number(b.match.alternateVersion) ||
        b.match.appearances - a.match.appearances ||
        b.match.score - a.match.score,
    )
    .map((item) => item.match)
}
