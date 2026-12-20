import { isObject } from '../http'
import {
  parseResults,
  text,
  isPositiveInteger,
  type ParsedResults,
  type RecordingMatch,
} from './musicbrainz'
import { rankRecordings } from './ranking'

export type SearchResults = ParsedResults & { suggested: RecordingMatch[] }

type SearchResponse =
  { cooldown: number; results: SearchResults } | { cooldown: number; error: string }

export async function searchRecordings(
  title: string,
  artist: string,
  signal: AbortSignal,
): Promise<SearchResponse> {
  const response = await fetch('/api/recordings?' + new URLSearchParams({ title, artist }), {
    headers: { 'X-Recording-Search': '1' },
    credentials: 'omit',
    redirect: 'error',
    signal,
  })
  const data: unknown = await response.json()
  const seconds = isObject(data) && data.cooldownSeconds
  const cooldown = isPositiveInteger(seconds) ? seconds : 0
  if (!response.ok)
    return { cooldown, error: (isObject(data) && text(data.error)) || 'Search failed.' }
  const results = parseResults(data)
  return {
    cooldown,
    results: { ...results, suggested: rankRecordings(results.matches, title, artist) },
  }
}
