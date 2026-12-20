import type { ManagedCollection } from '../library/library'
import { isObject } from '../http'
import {
  parseResults,
  parseArtists,
  parseReleaseGroups,
  text,
  isPositiveInteger,
  type ParsedResults,
  type Match,
} from './musicbrainz'
import { entities } from './entities'
import { rankMatches } from './ranking'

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
  const path = '/api/' + entities[kind] + 's?'
  const response = await fetch(path + new URLSearchParams({ title, artist }), {
    headers: { 'X-Catalogue-Search': '1' },
    credentials: 'omit',
    redirect: 'error',
    signal,
  })
  const data: unknown = await response.json()
  const seconds = isObject(data) && data.cooldownSeconds
  const cooldown = isPositiveInteger(seconds) ? seconds : 0
  if (!response.ok)
    return { cooldown, error: (isObject(data) && text(data.error)) || 'Search failed.' }
  const results: ParsedResults = parsers[kind](data)
  return {
    cooldown,
    results: { ...results, suggested: rankMatches(results.matches, title, artist) },
  }
}
