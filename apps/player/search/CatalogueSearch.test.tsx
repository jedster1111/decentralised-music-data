// @vitest-environment jsdom
import { parseCatalogueId } from '../../../shared/identifiers'
import { act, cleanup, fireEvent, waitFor, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { scopesFor } from '../session/oauth'
import type { Account } from '../../../shared/useSession'
import { LibraryReaderContext } from '../LibraryReaderContext'
import { pdsLibraryReader } from '../reader/pdsLibraryReader'
import { CatalogueSearch } from './CatalogueSearch'
import { useLibrary } from '../library/useLibrary'
import { parseResults } from './musicbrainz'
import { testAccount } from '../session/testAccount'
import { loadExamples } from '../library/examples'
import nude from './nude.test.json'
import pixies from './pixies.test.json'

import { id, title, radiohead, track, live } from './recordingFixtures'

const emptyReader = {
  ...pdsLibraryReader,
  loadLibrary: async (did: string) => ({ identity: { did }, saves: [], warnings: [] }),
}

const previewAccount = { did: testAccount.did, scope: 'atproto', fetch: vi.fn() }

function SearchPage({ account = previewAccount }: { account?: Account }) {
  const library = useLibrary(account)
  return (
    <>
      <button onClick={library.refresh}>Refresh library</button>
      <CatalogueSearch library={library} />
    </>
  )
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function enter() {
  render(
    <LibraryReaderContext value={emptyReader}>
      <SearchPage />
    </LibraryReaderContext>,
  )
  fireEvent.click(screen.getByText('Find a track, release or artist'))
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

test('closing the search page cancels a pending catalogue request', () => {
  const request = vi.fn((_url: string, _options: RequestInit) => new Promise<Response>(() => {}))
  vi.stubGlobal('fetch', request)
  fireEvent.click(enter())
  const { signal } = request.mock.calls[0][1]
  expect(signal?.aborted).toBe(false)
  cleanup()
  expect(signal?.aborted).toBe(true)
})

test('changing search type clears the preview without repeating the search', async () => {
  const request = vi.fn(async () => Response.json({ recordings: [track] }))
  vi.stubGlobal('fetch', request)
  fireEvent.click(enter())
  fireEvent.click(await screen.findByText('Preview save'))
  fireEvent.change(screen.getByLabelText('Find'), { target: { value: 'artist' } })
  screen.getByLabelText('Artist name')
  expect(screen.queryByText('Catalogue preview')).toBeNull()
  expect(screen.queryByText('Preview save')).toBeNull()
  expect(request).toHaveBeenCalledTimes(1)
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
  expect(value).not.toHaveProperty('release')
  expect(screen.queryByRole('combobox', { name: 'Release' })).toBeNull()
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
  const createTrack = vi.fn<Account['fetch']>().mockResolvedValue(Response.json({}))
  const account = {
    did,
    scope: canCreate ? scopesFor('track').create : 'atproto',
    fetch: createTrack,
  }
  const reader = {
    ...pdsLibraryReader,
    async loadLibrary(did: string, signal: AbortSignal) {
      const { saves, status } = await pdsLibraryReader.loadCollection(did, 'track', signal)
      return { identity: { did }, saves, warnings: status === 'complete' ? [] : ['invalid track'] }
    },
  }
  const view = render(
    <LibraryReaderContext value={reader}>
      <SearchPage account={account} />
    </LibraryReaderContext>,
  )
  fireEvent.click(screen.getByText('Find a track, release or artist'))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: title } })
  fireEvent.click(screen.getByText('Search MusicBrainz'))
  return { requests, createTrack, ...view }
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
  expect(screen.getAllByText('Add to library')).toHaveLength(1)
  fireEvent.click(screen.getAllByText('Preview save')[1])
  screen.getByText(/Date unknown/)
  screen.getByText(/Existing save · 2026/)
  expect(requests).toHaveLength(4)
  expect(requests.at(-1)).toBe(
    'GET https://pds.test/xrpc/com.atproto.repo.listRecords?repo=' +
      encodeURIComponent(did) +
      '&collection=' +
      queen.value.$type +
      '&limit=100&cursor=more',
  )
})

test('adds the studio recording separately and preserves an uncertain save across reordering', async () => {
  const page = {
    records: [{ ...saved, value: parseResults({ recordings: [live] }).matches[0].value }],
  }
  const { requests, createTrack, unmount } = signedSearch(
    [live, track],
    [page, page, page, page, page],
  )
  fireEvent.click(await screen.findByText('Add to library'))
  await screen.findByText('Retry public save')
  const draft = JSON.parse(String(createTrack.mock.calls[0][1]?.body))
  expect(draft.record).toEqual({
    ...parseResults({ recordings: [track] }).matches[0].value,
    savedAt: expect.any(String),
  })
  expect(new Date(draft.record.savedAt!).toISOString()).toBe(draft.record.savedAt)
  expect(draft.rkey).toEqual(expect.any(String))
  screen.getByText('at://' + did + '/' + queen.value.$type + '/' + draft.rkey, { exact: false })
  fireEvent.change(screen.getByLabelText('Order'), { target: { value: 'original' } })
  fireEvent.click(screen.getByText('Retry public save'))
  await screen.findByText('Retry public save')
  expect(JSON.parse(String(createTrack.mock.calls[1][1]?.body))).toEqual(draft)
  expect(requests.filter((url) => url.includes('/api/recordings'))).toHaveLength(1)
  unmount()
  expect(screen.queryByText('Retry public save')).toBeNull()
  expect(screen.queryByText('Add to library')).toBeNull()
})

test.each([
  ['1', { title: 'Hits' }],
  ['-1', undefined],
])('adds the selected release option %s without requiring a preview', async (choice, release) => {
  const page = { records: [] }
  const { createTrack } = signedSearch([track], [page, page, page])
  const add = await screen.findByText('Add to library')
  const picker = screen.getByRole('combobox', { name: 'Release' }) as HTMLSelectElement
  fireEvent.change(picker, { target: { value: choice } })
  fireEvent.click(add)
  expect(picker.disabled).toBe(true)
  await screen.findByText('Retry public save')
  const value = JSON.parse(String(createTrack.mock.calls[0][1]?.body)).record
  expect(value).toMatchObject({ title })
  expect('release' in value ? value.release : undefined).toEqual(release)
})

test('a saved track on another release still shows its original release and blocks adding', async () => {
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
  expect(screen.queryByText('Add to library')).toBeNull()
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
  fireEvent.click(await screen.findByText('Add to library'))
  await screen.findByText('✓ In library')
})

test('rechecks membership before adding and recognises a save by another app', async () => {
  signedSearch([queenMatch], [{ records: [] }, { records: [saved] }])
  fireEvent.click(await screen.findByText('Add to library'))
  await screen.findByText('✓ In library')
  fireEvent.click(screen.getByText('Preview save'))
  screen.getByText(/Date unknown/)
  expect(screen.queryByText('Add to library')).toBeNull()
})

test('failed pages and skipped records block adding until a complete read', async () => {
  signedSearch([track], [{ records: [], cursor: 'next' }, {}, { records: [{}] }, { records: [] }])
  await screen.findByText('Preview save')
  expect(screen.queryByText('Add to library')).toBeNull()
  fireEvent.click(screen.getByText('Refresh library'))
  await screen.findByText(/Some saves/)
  expect(screen.queryByText('Add to library')).toBeNull()
  fireEvent.click(screen.getByText('Refresh library'))
  await screen.findByText('Add to library')
})

test('identity-only sessions see membership without add controls', async () => {
  signedSearch([queenMatch, track], [{ records: [saved] }], false)
  await screen.findByText('✓ In library')
  expect(screen.queryByText('Add to library')).toBeNull()
})

test('signing out during a pending duplicate check cancels the write', async () => {
  let finish!: (page: unknown) => void
  const delayed = new Promise((resolve) => {
    finish = resolve
  })
  const { requests, createTrack, unmount } = signedSearch([track], [{ records: [] }, delayed])
  fireEvent.click(await screen.findByText('Add to library'))
  await waitFor(() => expect(requests).toHaveLength(5))
  unmount()
  await act(async () => finish({ records: [] }))
  expect(createTrack).not.toHaveBeenCalled()
  expect(screen.queryByText('Add to library')).toBeNull()
})

test('local search accepts just an artist', async () => {
  const request = vi.fn(async () => Response.json({ recordings: [track] }))
  vi.stubGlobal('fetch', request)
  const submit = enter()
  screen.getByText('Local MusicBrainz samples')
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: '' } })
  fireEvent.click(submit)
  await screen.findByText('Preview save')
  expect(request).toHaveBeenCalledWith('/api/recordings?title=&artist=Radiohead', expect.anything())
})

test('a blank submission clears the preview without another lookup', async () => {
  const request = vi.fn(async () => Response.json({ recordings: [track] }))
  vi.stubGlobal('fetch', request)
  const submit = enter()
  fireEvent.click(submit)
  fireEvent.click(await screen.findByText('Preview save'))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: '   ' } })
  fireEvent.change(screen.getByLabelText('Artist (optional)'), { target: { value: '' } })
  fireEvent.click(submit)
  screen.getByText('Enter a title or artist.')
  expect(screen.queryByText('Hide preview')).toBeNull()
  expect(request).toHaveBeenCalledTimes(1)
})

test('a partial read shows known matches but cannot establish absence for another track', async () => {
  signedSearch([queenMatch, track], [{ records: [saved, {}] }])
  await screen.findByText(/Some saves/)
  screen.getByText('✓ In library')
  expect(screen.queryByText('Add to library')).toBeNull()
})
