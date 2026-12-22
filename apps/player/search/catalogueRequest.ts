import { entities } from './entities.ts'
import { isObject } from '../../../shared/http.ts'
type Kind = keyof typeof entities
type Page = Record<string, unknown>
type Result = { status: number; body: Page }
type Search = (title: string, artist: string, kind: Kind) => Result | Promise<Result>
export type Timing = { nextAllowed: number; failureSeconds: number }
export type Schedule = (run: (timing: Timing) => Promise<Result>) => Promise<Result>

export function inMemorySchedule(): Schedule {
  const timing = { nextAllowed: 0, failureSeconds: 5 }
  return (run) => run(timing)
}
const normalize = (text: string) => (text ?? '').trim().replace(/\s+/g, ' ')
const phrase = (text: string) => '"' + text.replace(/["\\/]/g, '\\$&') + '"'

function retryDelay(response: Response) {
  const retry = response.headers.get('Retry-After') ?? ''
  const delay = /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - Date.now()
  return Number.isFinite(delay) ? delay : 0
}

async function upstreamError(response: Response) {
  const detail = await response.json().catch(() => null)
  const reason = typeof detail?.error === 'string' ? detail.error.slice(0, 250).trim() : ''
  const who = response.headers.get('X-RateLimit-Who')
  const zone = response.headers.get('X-RateLimit-Zone')
  return [
    'MusicBrainz returned HTTP ' + response.status + '.',
    reason,
    who && 'X-RateLimit-Who: ' + who.slice(0, 80) + '.',
    zone && 'X-RateLimit-Zone: ' + zone.slice(0, 80) + '.',
  ]
    .filter(Boolean)
    .join(' ')
}

function requestError(error: unknown) {
  if (error instanceof Error && error.name === 'TimeoutError') return 'MusicBrainz timed out.'
  if (error instanceof SyntaxError) return 'Unexpected response from MusicBrainz.'
  return 'Could not reach MusicBrainz.'
}

// Coalesce matching requests, but never queue or automatically retry a different search.
export function createSearch(
  request: typeof fetch,
  {
    record,
    schedule = inMemorySchedule(),
  }: {
    record?: (key: string, body: Page) => Promise<void>
    schedule?: Schedule
  } = {},
) {
  const cache = new Map<string, { body: Page; expires: number }>()
  let active: { key: string; promise: Promise<Result> } | undefined

  function failed(timing: Timing, error: string, retryAfter = 0) {
    const pause = Math.max(timing.failureSeconds * 1000, retryAfter)
    timing.failureSeconds = Math.min(timing.failureSeconds * 2, 60)
    timing.nextAllowed = Date.now() + pause
    return { status: 503, body: { error, cooldownSeconds: Math.ceil(pause / 1000) } }
  }

  async function lookup(query: string, key: string, entity: string, timing: Timing) {
    const url = new URL('https://musicbrainz.org/ws/2/' + entity)
    url.search = new URLSearchParams({ query, fmt: 'json', limit: '100' }).toString()
    try {
      const response = await request(url, {
        credentials: 'omit',
        redirect: 'error',
        signal: AbortSignal.timeout(12000),
      })
      if (!response.ok) return failed(timing, await upstreamError(response), retryDelay(response))
      const body: unknown = await response.json()
      if (!isObject(body) || !Array.isArray(body[entity + 's']))
        throw new SyntaxError('Invalid search response')
      timing.failureSeconds = 5
      const cooldownSeconds = 2
      timing.nextAllowed = Date.now() + cooldownSeconds * 1000
      if (record) {
        try {
          await record(key, body)
        } catch (error) {
          console.error('Could not save MusicBrainz results', error)
          return {
            status: 500,
            body: {
              error: 'Could not save local search results. Check the server log.',
              cooldownSeconds,
            },
          }
        }
      }
      if (cache.size >= 32) cache.delete(cache.keys().next().value!)
      cache.set(key, { body, expires: Date.now() + 30 * 60000 })
      return { status: 200, body: { ...body, cooldownSeconds } }
    } catch (error) {
      return failed(timing, requestError(error))
    }
  }

  return validatedSearch(async (title, artist, kind) => {
    const { entity, query } = buildQuery(title, artist, kind)
    const key = query.toLowerCase()
    const hit = cache.get(key)
    if (hit && hit.expires > Date.now()) return { status: 200, body: hit.body }
    cache.delete(key)
    if (active?.key === key) return active.promise
    if (active)
      return {
        status: 429,
        body: { error: 'Another search is running. Please wait for it to finish.' },
      }
    const promise = schedule(async (timing) => {
      const seconds = Math.ceil((timing.nextAllowed - Date.now()) / 1000)
      if (seconds > 0)
        return {
          status: 429,
          body: { error: 'The last search started a cooldown.', cooldownSeconds: seconds },
        }
      timing.nextAllowed = Date.now() + 2000
      return lookup(query, key, entity, timing)
    })
    active = { key, promise }
    try {
      return await active.promise
    } finally {
      active = undefined
    }
  })
}

export function validatedSearch(search: Search, allowArtistOnly = false) {
  return async (title: string, artist: string, kind: Kind = 'track') => {
    title = normalize(title)
    artist = normalize(artist)
    if (kind === 'artist') {
      if (!artist || artist.length > 200 || title)
        return { status: 400, body: { error: 'Enter an artist name of up to 200 characters.' } }
      return search(title, artist, kind)
    }
    if ((!title && !(allowArtistOnly && artist)) || title.length > 200 || artist.length > 200)
      return {
        status: 400,
        body: { error: 'Enter a title and use at most 200 characters per field.' },
      }
    return search(title, artist, kind)
  }
}

function buildQuery(title: string, artist: string, kind: Kind) {
  const entity = entities[kind]
  if (kind === 'artist') return { entity, query: 'artist:' + phrase(artist) }
  const field = kind === 'release' ? 'releasegroup' : 'recording'
  const query =
    field +
    ':' +
    phrase(title) +
    (artist ? ' AND artist:' + phrase(artist) : '') +
    ' AND status:official'
  return { entity, query }
}
