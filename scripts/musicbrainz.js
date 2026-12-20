import { entities } from '../src/search/entities.ts'
const userAgent =
  'DecentralisedMusicData/0.1 (https://github.com/jedster1111/decentralised-music-data)'
const normalize = (text) => (text ?? '').trim().replace(/\s+/g, ' ')
const phrase = (text) => '"' + text.replace(/["\\/]/g, '\\$&') + '"'

function retryDelay(response) {
  const retry = response.headers.get('Retry-After')
  const delay = /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - Date.now()
  return Number.isFinite(delay) ? delay : 0
}

async function upstreamError(response) {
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

// Shared by every tab on this dev server. Never queue searches or retry upstream.
export function createSearch(request = fetch, record) {
  const cache = new Map()
  let active
  let nextAllowed = 0
  let failureSeconds = 5

  function failed(error, retryAfter = 0) {
    const pause = Math.max(failureSeconds * 1000, retryAfter)
    failureSeconds = Math.min(failureSeconds * 2, 60)
    nextAllowed = Date.now() + pause
    return { status: 503, body: { error, cooldownSeconds: Math.ceil(pause / 1000) } }
  }

  async function lookup(query, key, entity) {
    const url = new URL('https://musicbrainz.org/ws/2/' + entity)
    url.search = new URLSearchParams({ query, fmt: 'json', limit: '100' })
    try {
      const response = await request(url, {
        headers: { 'User-Agent': userAgent },
        redirect: 'error',
        signal: AbortSignal.timeout(12000),
      })
      if (!response.ok) return failed(await upstreamError(response), retryDelay(response))
      const body = await response.json()
      if (!Array.isArray(body?.[entity + 's'])) throw new Error('Invalid search response')
      failureSeconds = 5
      const cooldownSeconds = 2
      nextAllowed = Date.now() + cooldownSeconds * 1000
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
      if (cache.size >= 32) cache.delete(cache.keys().next().value)
      cache.set(key, { body, expires: Date.now() + 30 * 60000 })
      return { status: 200, body: { ...body, cooldownSeconds } }
    } catch (error) {
      const reason =
        error.name === 'TimeoutError'
          ? 'MusicBrainz timed out.'
          : error instanceof SyntaxError || error.message === 'Invalid search response'
            ? 'Unexpected response from MusicBrainz.'
            : 'Could not reach MusicBrainz.'
      return failed(reason)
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
    const seconds = Math.ceil((nextAllowed - Date.now()) / 1000)
    if (seconds > 0)
      return {
        status: 429,
        body: { error: 'The last search started a cooldown.', cooldownSeconds: seconds },
      }
    active = { key, promise: lookup(query, key, entity) }
    try {
      return await active.promise
    } finally {
      active = undefined
    }
  })
}

export function validatedSearch(search, allowArtistOnly = false) {
  return async (title, artist, kind = 'track') => {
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

function buildQuery(title, artist, kind) {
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
