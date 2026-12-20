import type { ManagedCollection } from '../library/library'
import { isObject } from '../http'
import {
  parseResults,
  parseReleaseGroups,
  text,
  isPositiveInteger,
  type ParsedResults,
  type Match,
} from './musicbrainz'
import { rankMatches } from './ranking'

export type SearchResults = ParsedResults & { suggested: Match[] }

type SearchResponse =
  { cooldown: number; results: SearchResults } | { cooldown: number; error: string }

export async function searchCatalogue(
  kind: ManagedCollection,
  title: string,
  artist: string,
  signal: AbortSignal,
): Promise<SearchResponse> {
  const path = kind === 'track' ? '/api/recordings?' : '/api/release-groups?'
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
  const results: ParsedResults = kind === 'track' ? parseResults(data) : parseReleaseGroups(data)
  return {
    cooldown,
    results: { ...results, suggested: rankMatches(results.matches, title, artist) },
  }
}
