import { afterEach, expect, test, vi } from 'vitest'
import { createSearch } from './catalogueRequest.ts'

afterEach(() => vi.useRealTimers())

test('distinguishes a MusicBrainz busy response from our local cooldown', async () => {
  const request = vi.fn(async () => Response.json({ error: 'Server busy.' }, { status: 503 }))
  const search = createSearch(request)
  expect((await search('one')).body.error).toBe('MusicBrainz returned HTTP 503. Server busy.')
  expect((await search('one')).status).toBe(429)
  expect(request).toHaveBeenCalledTimes(1)
})

test.each([
  [
    { 'X-RateLimit-Who': 'search-shed', 'X-RateLimit-Zone': 'search' },
    'X-RateLimit-Who: search-shed. X-RateLimit-Zone: search.',
  ],
  [{ 'X-RateLimit-Who': 'global' }, 'X-RateLimit-Who: global.'],
  [{ 'X-RateLimit-Zone': 'global' }, 'X-RateLimit-Zone: global.'],
])('reports available rate limit headers even without JSON: %j', async (headers, expected) => {
  const search = createSearch(async () => new Response('Busy', { status: 503, headers }))
  expect((await search('one')).body.error).toBe('MusicBrainz returned HTTP 503. ' + expected)
})

test('shares concurrent searches, caches even empty results, and never queues other searches', async () => {
  vi.useFakeTimers()
  const request = vi.fn(async () => Response.json({ recordings: [] }))
  const search = createSearch(request)
  expect((await search('   ')).status).toBe(400)
  const first = search('Weird Fishes/Arpeggi', 'Radiohead')
  const repeat = search(' Weird  Fishes/Arpeggi ', 'radiohead')
  const other = search('other')
  expect((await other).status).toBe(429)
  expect(await first).toEqual(await repeat)
  expect(request).toHaveBeenCalledTimes(1)
  const [url, options] = request.mock.calls[0]
  expect(url.searchParams.get('query')).toBe(
    'recording:"Weird Fishes\\/Arpeggi" AND artist:"Radiohead" AND status:official',
  )
  expect(url.searchParams.get('limit')).toBe('100')
  expect(options.credentials).toBe('omit')
  expect(options.headers).toBeUndefined()
  vi.advanceTimersByTime(1999)
  expect((await search('other')).status).toBe(429)
  expect((await search('weird fishes/arpeggi', 'radiohead')).status).toBe(200)
  expect(request).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(1)
  expect((await search('other')).status).toBe(200)
  expect(request.mock.calls[1][0].searchParams.get('query')).toBe(
    'recording:"other" AND status:official',
  )
  vi.advanceTimersByTime(1800000)
  expect(request).toHaveBeenCalledTimes(2)
  await search('Weird Fishes/Arpeggi', 'Radiohead')
  expect(request).toHaveBeenCalledTimes(3)
})

test.each([
  ['503', 5000],
  ['429', 120000],
  ['timeout', 5000],
  ['date', 180000],
])('backs off after %s without automatic retries', async (kind, delay) => {
  vi.useFakeTimers({ now: 0 })
  const request = vi.fn(async () => {
    if (kind === 'timeout') throw new Error()
    const headers =
      kind === 'date'
        ? { 'Retry-After': new Date(delay).toUTCString() }
        : kind === '429'
          ? { 'Retry-After': '120' }
          : {}
    return new Response(null, { status: kind === '429' ? 429 : 503, headers })
  })
  const search = createSearch(request)
  expect(await search('one')).toMatchObject({
    status: 503,
    body: { cooldownSeconds: delay / 1000 },
  })
  vi.advanceTimersByTime(delay - 1)
  expect((await search('two')).status).toBe(429)
  vi.advanceTimersByTime(1)
  expect(request).toHaveBeenCalledTimes(1)
  await search('two')
  expect(request).toHaveBeenCalledTimes(2)
})

test('only upstream failures increase the delay and an upstream success resets it', async () => {
  vi.useFakeTimers({ now: 0 })
  const success = () => Response.json({ recordings: [] })
  const request = vi
    .fn(async () => new Response(null, { status: 503 }))
    .mockResolvedValueOnce(success())
  const search = createSearch(request)
  expect((await search('cached')).body.cooldownSeconds).toBe(2)
  vi.advanceTimersByTime(2000)
  for (const seconds of [5, 10, 20, 40, 60, 60]) {
    expect((await search('new')).body.cooldownSeconds).toBe(seconds)
    expect((await search('cached')).status).toBe(200)
    vi.advanceTimersByTime(seconds * 1000 - 1)
    expect(await search('new')).toMatchObject({ status: 429, body: { cooldownSeconds: 1 } })
    vi.advanceTimersByTime(1)
  }
  request.mockResolvedValueOnce(success())
  expect((await search('new')).status).toBe(200)
  vi.advanceTimersByTime(2000)
  expect((await search('another')).body.cooldownSeconds).toBe(5)
  expect(request).toHaveBeenCalledTimes(9)
})

test('release groups and recordings use separate cache entries and one cooldown', async () => {
  vi.useFakeTimers()
  const request = vi.fn(async (url) =>
    Response.json(
      url.pathname.endsWith('release-group') ? { 'release-groups': [] } : { recordings: [] },
    ),
  )
  const search = createSearch(request)
  const releases = () => search('Nude', 'Radiohead', 'release')
  expect((await releases()).status).toBe(200)
  const url = request.mock.calls[0][0]
  expect(url.pathname).toBe('/ws/2/release-group')
  expect(url.searchParams.get('query')).toBe(
    'releasegroup:"Nude" AND artist:"Radiohead" AND status:official',
  )
  expect((await search('Nude', 'Radiohead')).status).toBe(429)
  vi.advanceTimersByTime(2000)
  expect((await search('Nude', 'Radiohead')).body.recordings).toEqual([])
  expect((await releases()).body['release-groups']).toEqual([])
  expect(request).toHaveBeenCalledTimes(2)
})

test('searches artists by name without a release filter and shares the cooldown', async () => {
  const request = vi.fn(async () => Response.json({ artists: [] }))
  const search = createSearch(request)
  expect((await search('', '  ', 'artist')).status).toBe(400)
  expect((await search('', ' Queen ', 'artist')).status).toBe(200)
  const url = request.mock.calls[0][0]
  expect(url.pathname).toBe('/ws/2/artist')
  expect(url.searchParams.get('query')).toBe('artist:"Queen"')
  expect((await search('Nude')).status).toBe(429)
})
