import { videoId } from './videos'

function relationships(record: unknown, id: string) {
  if (
    !record ||
    typeof record !== 'object' ||
    !('id' in record) ||
    record.id !== id ||
    !('relations' in record) ||
    !Array.isArray(record.relations)
  )
    throw new Error('MusicBrainz returned an unreadable recording.')
  return record.relations
}

function matches(record: unknown, id: string) {
  const results = new Set<string>()
  for (const relation of relationships(record, id)) {
    if (typeof relation?.type !== 'string')
      throw new Error('MusicBrainz returned an unreadable link.')
    if (!['free streaming', 'streaming'].includes(relation?.type)) continue
    if (relation.ended) continue
    if (typeof relation.url?.resource !== 'string')
      throw new Error('MusicBrainz returned an unreadable link.')
    const video = videoId(relation.url.resource)
    if (video) results.add(video)
  }
  return [...results]
}

const cooldownKey = 'player.musicbrainz.next'
let next = 0

function waitUntil(time: number) {
  next = time
  try {
    localStorage.setItem(cooldownKey, String(time))
  } catch {
    /* Per-tab limit in private browsing. */
  }
}

function nextRequest() {
  try {
    const shared = Number(localStorage.getItem(cooldownKey))
    if (Number.isFinite(shared)) return Math.max(next, shared)
  } catch {
    /* Storage disabled. */
  }
  return next
}

async function request(id: string) {
  const wait = nextRequest() - Date.now()
  if (wait > 0) throw new Error('MusicBrainz is busy. Retry in ' + Math.ceil(wait / 1000) + 's.')
  waitUntil(Date.now() + 1100)
  const response = await fetch(
    'https://musicbrainz.org/ws/2/recording/' + id + '?inc=url-rels&fmt=json',
    { credentials: 'omit', signal: AbortSignal.timeout(12000) },
  )
  if (!response.ok) {
    const after = response.headers.get('retry-after') ?? ''
    const seconds = Number(after)
    const until = Number.isFinite(seconds) ? Date.now() + seconds * 1000 : Date.parse(after)
    const retry = Math.max(Date.now() + 5000, until || 0)
    waitUntil(retry)
    throw new Error(
      'MusicBrainz returned ' +
        response.status +
        '. Retry in ' +
        Math.ceil((retry - Date.now()) / 1000) +
        's.',
    )
  }
  return matches(await response.json(), id)
}

const cache = new Map<string, Promise<string[]>>()

// Share successful lookups (including empty ones) and in-flight requests for this tab.
export function discover(id: string) {
  const cached = cache.get(id)
  if (cached) return cached
  const pending = navigator.locks
    ? navigator.locks.request('player.musicbrainz', { ifAvailable: true }, (lock) => {
        if (!lock) throw new Error('A MusicBrainz lookup is in progress. Retry shortly.')
        return request(id)
      })
    : request(id)
  cache.set(id, pending)
  pending.catch(() => cache.delete(id))
  return pending
}
