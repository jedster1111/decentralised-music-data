// @vitest-environment jsdom
import { parseCatalogueId } from '../library/catalogue'
import { act, cleanup, fireEvent, waitFor, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { TrackSearch } from './TrackSearch'
import { parseResults } from './musicbrainz'
import { testAccount } from '../session/testAccount'
import { loadExamples } from '../library/examples'
import nude from './nude.test.json'
import pixies from './pixies.test.json'

import { id, title, radiohead, track, live } from './recordingFixtures'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function enter() {
  render(<TrackSearch />)
  fireEvent.click(screen.getByText('Find a track'))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: title } })
  fireEvent.change(screen.getByLabelText('Artist (optional)'), { target: { value: 'Radiohead' } })
  return screen.getByText('Search MusicBrainz')
}

test('only submit searches, then preview locally with no write or lookup', async () => {
  const request = vi.fn(async (_url: string) => Response.json({ count: 37, recordings: [track] }))
  vi.stubGlobal('fetch', request)
  const submit = enter()
  expect(request).not.toHaveBeenCalled()
  fireEvent.click(submit)
  fireEvent.click(submit)
  fireEvent.click(await screen.findByText('Preview save'))
  screen.getByText(/Showing 1 of 37 matches/)
  expect(screen.queryByText('Show more')).toBeNull()
  screen.getByText('5:18')
  screen.getByText('2007')
  const release = screen.getByRole('combobox', { name: 'Release' })
  screen.getByText('In Rainbows · Album')
  screen.getByText('Hits · Compilation · Album')
  expect(JSON.parse(document.querySelector('pre')!.textContent!)).toEqual({
    $type: 'uk.co.jedthompson.music.library.track',
    title,
    durationMs: 318000,
    release: { title: 'In Rainbows' },
    artistCredits: [{ name: 'Radiohead', catalogueIds: ['musicbrainz.org:' + radiohead] }],
    catalogueIds: ['musicbrainz.org:' + id],
  })
  fireEvent.change(release, { target: { value: '1' } })
  expect(JSON.parse(document.querySelector('pre')!.textContent!).release).toEqual({ title: 'Hits' })
  fireEvent.change(release, { target: { value: '-1' } })
  expect(JSON.parse(document.querySelector('pre')!.textContent!)).not.toHaveProperty('release')
  fireEvent.click(screen.getByText('Hide preview'))
  expect(request).toHaveBeenCalledTimes(1)
  expect(request.mock.calls[0][0]).toBe(
    '/api/recordings?title=Weird+Fishes%2FArpeggi&artist=Radiohead',
  )
})

test('a remix description is saved even without a known release or duration', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json({ recordings: [{ id, title: 'Example', disambiguation: 'club remix' }] }),
  )
  fireEvent.click(enter())
  await screen.findByText('club remix')
  screen.getByText('Showing 1 match.')
  fireEvent.click(screen.getByText('Preview save'))
  const value = JSON.parse(document.querySelector('pre')!.textContent!)
  expect(value.version).toBe('club remix')
  expect(value.durationMs).toBeUndefined()
  expect(value.release).toBeUndefined()
  expect(screen.queryByText('Release')).toBeNull()
})

test('compares all Nude matches locally without changing the selected track', async () => {
  const request = vi.fn(async () => Response.json(nude))
  vi.stubGlobal('fetch', request)
  const submit = enter()
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Nude' } })
  fireEvent.click(submit)
  const order = await screen.findByRole('combobox', { name: 'Order' })
  const ids = () =>
    screen.getAllByRole('link').map((link) => link.getAttribute('href')?.split('/').pop())
  const original = nude.recordings.map((r) => r.id)
  const album = 'f3bea96c-5ebf-4d37-990d-14f1bc281459'
  expect(original[9]).toBe(album)
  expect(ids()[0]).toBe(album)
  expect(ids()[1]).toBe(original[5])
  expect(ids()).toHaveLength(10)
  screen.getByText('Showing 10 of 16 matches.')
  fireEvent.click(screen.getByText('Show more'))
  screen.getByText('Showing 16 matches.')
  expect(screen.queryByText('Show more')).toBeNull()
  expect(ids().sort()).toEqual([...original].sort())
  screen.getByText('On 20 official album or single editions')
  fireEvent.click(screen.getAllByText('Preview save')[0])
  const picker = screen.getAllByRole('combobox', { name: 'Release' })[0]
  expect(picker.querySelectorAll('option')).toHaveLength(4)
  fireEvent.change(picker, { target: { value: '1' } })
  const preview = document.querySelector('pre')!.textContent
  expect(JSON.parse(preview!).durationMs).toBe(255386)
  expect(JSON.parse(preview!).release.title).not.toBe('In Rainbows')
  expect(preview).toContain(album)
  fireEvent.change(order, { target: { value: 'original' } })
  expect(ids()).toEqual(original)
  expect(document.querySelector('pre')!.textContent).toBe(preview)
  fireEvent.change(order, { target: { value: 'suggested' } })
  expect(ids()[0]).toBe(album)
  expect(request).toHaveBeenCalledTimes(1)
})

test('changing order keeps a preview beyond the first ten visible and a new search resets the list', async () => {
  const request = vi.fn(async () =>
    Response.json({ recordings: [...nude.recordings, ...pixies.recordings] }),
  )
  vi.stubGlobal('fetch', request)
  const submit = enter()
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Where is my mind' } })
  fireEvent.change(screen.getByLabelText('Artist (optional)'), { target: { value: 'Pixies' } })
  fireEvent.click(submit)
  const order = await screen.findByRole('combobox', { name: 'Order' })
  fireEvent.click(screen.getAllByText('Preview save')[0])
  fireEvent.change(order, { target: { value: 'original' } })
  expect(document.querySelector('pre')!.textContent).toContain(pixies.recordings[1].id)
  expect(request).toHaveBeenCalledTimes(1)
  fireEvent.click(submit)
  await screen.findByText('Showing 10 of 19 matches.')
  expect(screen.getByLabelText('Order')).toHaveProperty('value', 'original')
  expect(document.querySelector('pre')).toBeNull()
})

test('counts down on the button and waits for a manual retry', async () => {
  vi.useFakeTimers()
  const request = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ error: 'Server busy.', cooldownSeconds: 5 }, { status: 503 }),
    )
    .mockResolvedValueOnce(Response.json({ recordings: [], cooldownSeconds: 2 }))
  vi.stubGlobal('fetch', request)
  const submit = enter()
  await act(async () => {
    fireEvent.click(submit)
  })
  screen.getByText('Server busy.')
  screen.getByText('Search in 5s')
  expect(submit.hasAttribute('disabled')).toBe(true)
  fireEvent.click(submit)
  act(() => {
    vi.advanceTimersByTime(1000)
  })
  screen.getByText('Search in 4s')
  act(() => {
    vi.advanceTimersByTime(4000)
  })
  screen.getByText('Search MusicBrainz')
  expect(request).toHaveBeenCalledTimes(1)
  await act(async () => {
    fireEvent.click(submit)
  })
  screen.getByText('Search in 2s')
  screen.getByText('No tracks found.')
  expect(screen.queryByRole('alert')).toBeNull()
})

const { did } = testAccount
const queen = loadExamples().find((save) =>
  save.value.catalogueIds?.[0].startsWith('musicbrainz.org:b1a9c0e9'),
)!
const saved = { uri: 'at://' + did + '/' + queen.key, cid: 'test', value: queen.value }
const queenMatch = {
  id: parseCatalogueId(queen.value.catalogueIds![0]).id,
  title: 'Bohemian Rhapsody',
}

function signedSearch(recordings: unknown[], pages: unknown[], canCreate = true) {
  const requests: string[] = []
  const responses = pages.values()
  vi.stubGlobal('fetch', async (url: URL | string, options: RequestInit) => {
    requests.push((options.method ?? 'GET') + ' ' + url)
    if (typeof url === 'string' && url.startsWith('/api/recordings?'))
      return Response.json({ recordings })
    if (String(url) === 'https://plc.directory/' + did)
      return Response.json({
        id: did,
        service: [
          {
            id: '#atproto_pds',
            type: 'AtprotoPersonalDataServer',
            serviceEndpoint: 'https://pds.test',
          },
        ],
      })
    const page = await responses.next().value
    return Response.json(page)
  })
  const view = render(<TrackSearch did={did} canCreate={canCreate} />)
  fireEvent.click(screen.getByText('Find a track'))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: title } })
  fireEvent.click(screen.getByText('Search MusicBrainz'))
  return { requests, ...view }
}

test('checks all pages once for all matches and shows existing addresses without preparing duplicates', async () => {
  const second = {
    ...saved,
    uri: saved.uri.slice(0, -1) + 'e',
    value: { ...saved.value, title: 'Other spelling', savedAt: '2026-01-01T00:00:00Z' },
  }
  const { requests } = signedSearch(
    [queenMatch, track],
    [{ records: [], cursor: 'more' }, { records: [saved, second] }],
  )
  await screen.findByText('✓ In library')
  expect(screen.getAllByText('Prepare save')).toHaveLength(1)
  fireEvent.click(screen.getAllByText('Preview save')[1])
  screen.getByText(/Date unknown/)
  screen.getByText(/Existing save · 2026/)
  expect(requests).toHaveLength(4)
  expect(requests[3]).toBe(
    'GET https://pds.test/xrpc/com.atproto.repo.listRecords?repo=' +
      encodeURIComponent(did) +
      '&collection=' +
      queen.value.$type +
      '&limit=100&cursor=more',
  )
})

test('prepares the studio track separately from a live version, preserving the draft across reordering', async () => {
  const page = {
    records: [
      {
        ...saved,
        value: {
          ...parseResults({ recordings: [live] }).matches[0].value,
        },
      },
    ],
  }
  const { requests, rerender } = signedSearch([live, track], [page, page, page])
  fireEvent.click(await screen.findByText('Prepare save'))
  const region = await screen.findByRole('region', { name: 'Prepared track save' })
  const json = JSON.parse(region.querySelector('pre')!.textContent!)
  expect(json).toEqual({
    ...parseResults({ recordings: [track] }).matches[0].value,
    savedAt: expect.any(String),
  })
  expect(new Date(json.savedAt).toISOString()).toBe(json.savedAt)
  const uri = screen.getByText(/^at:\/\//).textContent
  expect(uri).toContain('at://' + did + '/' + queen.value.$type + '/')
  fireEvent.change(screen.getByLabelText('Order'), { target: { value: 'original' } })
  expect(screen.getByText(/^at:\/\//).textContent).toBe(uri)
  expect(requests).toHaveLength(5)
  expect(requests.every((request) => request.startsWith('GET '))).toBe(true)
  fireEvent.click(screen.getByText('Discard preparation'))
  fireEvent.click(screen.getByText('Prepare save'))
  expect((await screen.findByText(/^at:\/\//)).textContent).not.toBe(uri)
  rerender(<TrackSearch />)
  expect(screen.queryByText(/^at:\/\//)).toBeNull()
  expect(screen.queryByText('Prepare save')).toBeNull()
})

test('preparation captures the chosen release and freezes it until discard', async () => {
  const page = { records: [] }
  const { requests } = signedSearch([track], [page, page, page])
  const prepare = await screen.findByText('Prepare save')
  const picker = screen.getByRole('combobox', { name: 'Release' }) as HTMLSelectElement
  fireEvent.change(picker, { target: { value: '1' } })
  fireEvent.click(prepare)
  const prepared = await screen.findByRole('region', { name: 'Prepared track save' })
  expect(JSON.parse(prepared.querySelector('pre')!.textContent!).release).toEqual({ title: 'Hits' })
  expect(picker.disabled).toBe(true)
  fireEvent.click(screen.getByText('Discard preparation'))
  fireEvent.change(picker, { target: { value: '-1' } })
  fireEvent.click(screen.getByText('Prepare save'))
  const next = await screen.findByRole('region', { name: 'Prepared track save' })
  expect(JSON.parse(next.querySelector('pre')!.textContent!).release).toBeUndefined()
  expect(requests).toHaveLength(7)
})

test('a saved track on another release still shows its original release and blocks preparation', async () => {
  const existing = {
    ...saved,
    value: {
      ...parseResults({ recordings: [track] }).matches[0].value,
      release: { title: 'Other album' },
    },
  }
  signedSearch([track], [{ records: [existing] }])
  await screen.findByText('✓ In library')
  fireEvent.click(screen.getByText('Preview save'))
  screen.getByText('Saved release · Other album')
  expect(screen.queryByText('Prepare save')).toBeNull()
})

test('only a matching track ID in the same catalogue counts towards membership', async () => {
  const foreign = {
    ...saved,
    value: {
      ...saved.value,
      catalogueIds: ['catalogue.example:' + id],
      artistCredits: [{ name: 'A', catalogueIds: ['musicbrainz.org:' + id] }],
    },
  }
  const matched = {
    ...saved,
    value: { ...saved.value, catalogueIds: ['catalogue.example:x:y', 'musicbrainz.org:' + id] },
  }
  signedSearch([track], [{ records: [foreign] }, { records: [matched] }])
  fireEvent.click(await screen.findByText('Prepare save'))
  await screen.findByText('✓ In library')
  expect(screen.queryByText('Discard preparation')).toBeNull()
})

test('rechecks membership when preparing and recognises a save by another app', async () => {
  signedSearch([queenMatch], [{ records: [] }, { records: [saved] }])
  fireEvent.click(await screen.findByText('Prepare save'))
  await screen.findByText('✓ In library')
  screen.getByText(/Date unknown/)
  expect(screen.queryByText('Prepare save')).toBeNull()
  expect(screen.queryByText('Discard preparation')).toBeNull()
})

test('failed pages and skipped records block preparation until a complete read', async () => {
  signedSearch([track], [{ records: [], cursor: 'next' }, {}, { records: [{}] }, { records: [] }])
  await screen.findByText(/Couldn’t check/)
  expect(screen.queryByText('Prepare save')).toBeNull()
  fireEvent.click(screen.getByText('Retry check'))
  await screen.findByText(/Some tracks/)
  expect(screen.queryByText('Prepare save')).toBeNull()
  fireEvent.click(screen.getByText('Retry check'))
  await screen.findByText('Prepare save')
})

test('identity-only sessions see membership without preparation controls', async () => {
  signedSearch([queenMatch, track], [{ records: [saved] }], false)
  await screen.findByText('✓ In library')
  expect(screen.queryByText('Prepare save')).toBeNull()
})

test('hiding a preview during a recheck prevents a late draft', async () => {
  let finish!: (page: unknown) => void
  const delayedPage = new Promise((resolve) => {
    finish = resolve
  })
  const empty = { records: [] }
  const { requests } = signedSearch([track], [empty, delayedPage, empty])
  fireEvent.click(await screen.findByText('Prepare save'))
  await waitFor(() => expect(requests).toHaveLength(5))
  fireEvent.click(screen.getByText('Hide preview'))
  await screen.findByText('Prepare save')
  await act(async () => {
    finish(empty)
  })
  expect(screen.queryByText('Discard preparation')).toBeNull()
  screen.getByText('Preview save')
})

test('a blank submission clears the preview without another lookup', async () => {
  const request = vi.fn(async () => Response.json({ recordings: [track] }))
  vi.stubGlobal('fetch', request)
  const submit = enter()
  fireEvent.click(submit)
  fireEvent.click(await screen.findByText('Preview save'))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: '   ' } })
  fireEvent.click(submit)
  screen.getByText('Enter a track title.')
  expect(screen.queryByText('Hide preview')).toBeNull()
  expect(request).toHaveBeenCalledTimes(1)
})

test('a partial read shows known matches but cannot establish absence for another track', async () => {
  signedSearch([queenMatch, track], [{ records: [saved, {}] }])
  await screen.findByText(/Some tracks/)
  screen.getByText('✓ In library')
  expect(screen.queryByText('Prepare save')).toBeNull()
})
