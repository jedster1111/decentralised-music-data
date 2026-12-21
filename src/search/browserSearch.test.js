// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { browserSchedule } from './browserSearch'
import { createSearch } from './catalogueRequest'
import { searchCatalogue } from './searchCatalogue'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  localStorage.clear()
})

test('live mode goes directly to MusicBrainz without login or Vite headers', async () => {
  vi.stubEnv('MODE', 'live')
  const request = vi.fn(async () => Response.json({ count: 0, artists: [] }))
  vi.stubGlobal('fetch', request)
  const result = await searchCatalogue('artist', '', 'Queen', new AbortController().signal)
  expect(result).toMatchObject({ cooldown: 2, results: { matches: [] } })
  const [url, options] = request.mock.calls[0]
  expect(url.origin + url.pathname).toBe('https://musicbrainz.org/ws/2/artist')
  expect(options.credentials).toBe('omit')
  expect(options.headers).toBeUndefined()
})

test('tabs reject overlapping searches and share backoff without persisting queries', async () => {
  vi.useFakeTimers({ now: 0 })
  let busy = false
  const locks = {
    async request(key, options, run) {
      expect(options.ifAvailable).toBe(true)
      if (busy) return run(null)
      busy = true
      try {
        return await run({ name: key })
      } finally {
        busy = false
      }
    },
  }
  vi.stubGlobal('navigator', { locks })
  const request = vi.fn(async () => new Response(null, { status: 503 }))
  const tab = () => createSearch(request, { schedule: browserSchedule() })
  const first = tab()
  const second = tab()
  const pending = first('Nude')
  expect((await second('Other')).body.error).toContain('Another tab')
  expect((await pending).body.cooldownSeconds).toBe(5)
  expect(JSON.parse(localStorage.getItem('musicbrainz.cooldown'))).toEqual({
    nextAllowed: 5000,
    failureSeconds: 10,
  })
  expect((await second('Other')).status).toBe(429)
  vi.advanceTimersByTime(5000)
  expect((await second('Other')).body.cooldownSeconds).toBe(10)
  expect((await tab()('Third')).status).toBe(429)
  expect(request).toHaveBeenCalledTimes(2)
})
