import type { ManagedCollection } from '../library/library'
import { isObject } from '../../../shared/http'
import {
  parseResults,
  parseArtists,
  parseReleaseGroups,
  text,
  isPositiveInteger,
  type ParsedResults,
  type Match,
} from './musicbrainz'
import { developmentSearch } from './developmentSearch'
import { rankMatches } from './ranking'
import { browserSearch } from './browserSearch'

const parsers = { artist: parseArtists, release: parseReleaseGroups, track: parseResults }
export type SearchResults = ParsedResults & { suggested: Match[] }

type SearchResponse =
  { cooldown: number; results: SearchResults } | { cooldown: number; error: string }

export async function searchCatalogue(
  kind: ManagedCollection,
  title: string,
  artist: string,
  signal: AbortSignal,
): Promise<SearchResponse> {
  const { status, body: data } =
    import.meta.env.PROD || import.meta.env.MODE === 'live'
      ? await browserSearch(title, artist, kind)
      : await developmentSearch(kind, title, artist, signal)
  const seconds = isObject(data) && data.cooldownSeconds
  const cooldown = isPositiveInteger(seconds) ? seconds : 0
  if (status !== 200)
    return { cooldown, error: (isObject(data) && text(data.error)) || 'Search failed.' }
  const results: ParsedResults = parsers[kind](data)
  return {
    cooldown,
    results: { ...results, suggested: rankMatches(results.matches, title, artist) },
  }
}
