// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { discover } from './discovery'
import { videoId } from '../../../shared/providers'

const first = 'A_cd-123456'
const second = 'Bcd_3456789'
const watch = 'https://www.youtube.com/watch?v=' + first
const resource = (link: string, type = 'free streaming', ended = false) => ({
  type,
  ended,
  url: { resource: link },
})

it.each([
  watch,
  watch + '&t=65',
  'https://youtu.be/' + first + '?si=xyz',
  'https://music.youtube.com/watch?v=' + first,
  'https://www.youtube.com/shorts/' + first,
])('extracts only a video ID from %s', (input) => {
  expect(videoId(input)).toBe(first)
})

it.each([
  first,
  'javascript:alert(1)',
  'http://youtu.be/' + first,
  'https://youtube.com.evil.example/watch?v=' + first,
  'https://youtube.com@evil.example/watch?v=' + first,
  'https://evil.example@youtube.com/watch?v=' + first,
  'https://youtu.be:8888/' + first,
  'https://youtu.be/' + first + '/more',
  watch + 'x',
  watch + '&v=' + second,
  'https://youtube.com/playlist?list=' + first,
  watch.slice(0, -2),
])('rejects malformed or ambiguous links including %s', (input) => {
  expect(videoId(input)).toBeUndefined()
})

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.resetModules()
})

it('allows retry after malformed recording data instead of caching a false absence', async () => {
  vi.useFakeTimers()
  const { discover: lookup } = await import('./discovery')
  const requests = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ id: 'other', relations: [resource(watch)] }))
    .mockResolvedValueOnce(
      Response.json({ id: 'requested', relations: [{ type: 'streaming', url: {} }] }),
    )
    .mockResolvedValueOnce(Response.json({ id: 'requested', relations: [resource(watch)] }))
  vi.stubGlobal('fetch', requests)
  await expect(lookup('requested')).rejects.toThrow(/unreadable recording/)
  vi.advanceTimersByTime(1200)
  await expect(lookup('requested')).rejects.toThrow(/unreadable link/)
  vi.advanceTimersByTime(1200)
  await expect(lookup('requested')).resolves.toEqual([first])
})

it('shares an in-flight lookup, caches successes and limits subsequent requests', async () => {
  vi.useFakeTimers()
  const requests = vi.fn(async () =>
    Response.json({
      id: 'recording',
      relations: [
        resource(watch),
        resource('https://youtu.be/' + first),
        resource('https://music.youtube.com/watch?v=' + second, 'streaming'),
        resource('https://youtu.be/12345678901', 'samples'),
        resource('https://youtu.be/abcdefghijk', 'free streaming', true),
        resource('https://example.com/watch?v=' + first),
      ],
    }),
  )
  vi.stubGlobal('fetch', requests)
  const initial = discover('recording')
  expect(discover('recording')).toBe(initial)
  await expect(initial).resolves.toEqual([first, second])
  await expect(discover('recording')).resolves.toEqual([first, second])
  await expect(discover('another')).rejects.toThrow(/busy/)
  expect(requests).toHaveBeenCalledTimes(1)
})

it('respects Retry-After, allows manual retry and caches a confirmed empty result', async () => {
  vi.useFakeTimers()
  const { discover: lookup } = await import('./discovery')
  const requests = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 503, headers: { 'retry-after': '10' } }))
    .mockResolvedValueOnce(Response.json({ id: 'unknown', relations: [] }))
  vi.stubGlobal('fetch', requests)
  await expect(lookup('unknown')).rejects.toThrow(/503/)
  vi.advanceTimersByTime(6000)
  await expect(lookup('unknown')).rejects.toThrow(/busy/)
  vi.advanceTimersByTime(4000)
  await expect(lookup('unknown')).resolves.toEqual([])
  await expect(lookup('unknown')).resolves.toEqual([])
  expect(requests).toHaveBeenCalledTimes(2)
})
