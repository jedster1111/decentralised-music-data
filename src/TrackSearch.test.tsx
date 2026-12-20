// @vitest-environment jsdom
import { parseCatalogueId } from './catalogue'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { TrackSearch } from './TrackSearch'
import { parseResults, rankRecordings } from './musicbrainz'
import { testAccount } from './testAccount'
import { loadExamples } from './examples'
import { describe, formatCredits } from './library'
import nude from './nude.test.json'
import pixies from './pixies.test.json'

const id = 'f74b48a6-5a60-4b5a-864d-3ecb7e983c31'
const title = 'Weird Fishes/Arpeggi'
const radiohead = 'a74b1b7f-71a5-4011-9441-d0b5e4122711'
const track = {
  id,
  title,
  'artist-credit': [{ name: 'Radiohead', artist: { id: radiohead } }],
  length: 318000,
  'first-release-date': '2007-10-10',
  releases: [
    {
      title: 'Hits',
      'release-group': { 'primary-type': 'Album', 'secondary-types': ['Compilation'] },
    },
    {
      title: 'In Rainbows (edition)',
      'release-group': { title: 'In Rainbows', 'primary-type': 'Album' },
    },
    { title: 'In Rainbows' },
    { title: 'Hits' },
  ],
}
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('invalid results are skipped and credited names retain join phrases', () => {
  const result = parseResults({
    recordings: [
      null,
      { id, title: '  ' },
      { id: 'invalid', title },
      { id, title, 'artist-credit': [{ name: 'A', joinphrase: ' feat. ' }, { name: 'B' }] },
    ],
  })
  expect(result.skipped).toBe(3)
  const { artistCredits } = result.matches[0].value
  expect(artistCredits).toEqual([{ name: 'A', joinPhrase: ' feat. ' }, { name: 'B' }])
  expect(formatCredits(artistCredits)).toBe('A feat. B')
})

test('keeps credited spellings, ignores malformed artist IDs and ranks individual collaborators', () => {
  const { matches } = parseResults({
    recordings: [
      track,
      {
        ...track,
        id: 'c01875b4-0928-41e8-9002-a6dba4f4fe2e',
        'artist-credit': [
          { name: 'A', artist: { name: 'Another name', id: radiohead.toUpperCase() } },
          { name: 'B', artist: { id: 'bad' } },
        ],
      },
    ],
  })
  const credits = matches[1].value.artistCredits
  expect(credits).toEqual([
    { name: 'A', catalogueIds: ['musicbrainz.org:' + radiohead] },
    { name: 'B' },
  ])
  expect(formatCredits(credits)).toBe('A, B')
  expect(rankRecordings(matches, title, 'B')[0]).toBe(matches[1])
})

test('shows an official appearance ahead of a bootleg without losing the other title', () => {
  const { matches } = parseResults({
    recordings: [
      {
        ...track,
        releases: [
          { title: 'Unofficial anthology', status: 'Bootleg' },
          { title: 'In Rainbows', status: 'Official' },
        ],
      },
    ],
  })
  expect(matches[0].value.release).toEqual({ title: 'In Rainbows' })
  expect(matches[0].options.map((option) => option.context.title)).toEqual([
    'In Rainbows',
    'Unofficial anthology',
  ])
})

test('the selector groups editions by release group ID and keeps distinct namesakes apart', () => {
  const album = '6e335887-60ba-38f0-95af-fae7774336bf'
  const single = '00000000-0000-0000-0000-000000000002'
  const edition = {
    title: 'Edition',
    id: '00000000-0000-0000-0000-000000000001',
    'release-group': { title: 'Same', id: album },
  }
  const [match] = parseResults({
    recordings: [
      {
        ...track,
        releases: [
          edition,
          { ...edition, id: 'another' },
          { ...edition, 'release-group': { title: 'Same', id: single } },
          { ...edition, 'release-group': { id: 'bad' } },
        ],
      },
    ],
  }).matches
  expect(match.options.map((option) => option.context)).toEqual([
    { title: 'Same', catalogueIds: ['musicbrainz.org:' + album] },
    { title: 'Same', catalogueIds: ['musicbrainz.org:' + single] },
    { title: 'Edition' },
  ])
  expect(match.options[0].label).not.toBe(match.options[1].label)
})

test('unknown or invalid optional metadata is omitted', () => {
  for (const length of [0, -1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1, '100']) {
    const [match] = parseResults({
      recordings: [{ id, title, length, disambiguation: '  ', releases: [{ title: ' ' }] }],
    }).matches
    expect(match.value.durationMs).toBeUndefined()
    expect(match.value.version).toBeUndefined()
    expect(match.value.release).toBeUndefined()
  }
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

test('preserves track order and keeps release labels distinct from version notes', () => {
  const liveId = 'c01875b4-0928-41e8-9002-a6dba4f4fe2e'
  const { matches } = parseResults({
    recordings: [
      {
        id: liveId,
        title,
        disambiguation: 'live, London',
        releases: [
          null,
          {
            title: 'From the Basement',
            'release-group': { 'secondary-types': ['Live'], 'primary-type': 'Album' },
          },
        ],
      },
      track,
      { id: 'adb125df-a4dc-446b-987c-9dedd8306363', title, releases: [track.releases[0]] },
    ],
  })
  expect(matches.map((m) => m.id)).toEqual([liveId, id, 'adb125df-a4dc-446b-987c-9dedd8306363'])
  expect(matches[0].value.version).toBe('live, London')
  expect(matches[0].options[0].label).toBe('From the Basement · Live · Album')
  expect(matches[0].year).toBeUndefined()
  expect(matches[2].options[0].label).toBe('Hits · Compilation · Album')
  expect(matches[2].value.version).toBeUndefined()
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

test('a missing question mark does not promote the Pixies live track over Surfer Rosa', () => {
  const { matches } = parseResults(pixies)
  for (const title of ['Where is my mind', 'Where Is My Mind?']) {
    const [first] = rankRecordings(matches, title, 'Pixies')
    expect(first.value.release?.title).toBe('Surfer Rosa')
    expect(first.value.title).toBe('Where Is My Mind?')
  }
  expect(rankRecordings(matches, 'Where Is My Mind? (live)', 'Pixies')[0]).toBe(matches[2])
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
  expect(document.querySelector('pre')).toBeNull()
})

test('exact title and credit take priority, then score breaks ties in catalogue order', () => {
  const { matches } = parseResults(nude)
  const base = matches[1]
  const other = { ...base, value: { ...base.value, artistCredits: [{ name: 'Other' }] } }
  const lower = { ...base, score: 98 }
  const equal = matches[4]
  const input = [other, lower, base, equal, matches[10]]
  expect(rankRecordings(input, ' nude ', 'radioHEAD')).toEqual([
    base,
    equal,
    lower,
    other,
    matches[10],
  ])
  expect(rankRecordings(input, 'Nude', '')[0]).toBe(other)
  expect(rankRecordings(input, 'Nude (Voodoo Friends remix)', '')[0]).toBe(matches[10])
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
const live = {
  ...track,
  id: 'c01875b4-0928-41e8-9002-a6dba4f4fe2e',
  length: 340000,
  disambiguation: 'Live session',
  releases: [{ title: 'From the Basement' }],
}

test('studio and live matches share artist identity and remain distinguishable offline', () => {
  const [studio, performance] = parseResults({ recordings: [track, live] }).matches
  expect(describe(studio.value).details).toBe('In Rainbows · 5:18')
  expect(describe(performance.value).details).toBe('Live session · From the Basement · 5:40')
  expect(studio.value.artistCredits).toEqual(performance.value.artistCredits)
  expect(studio.value.catalogueIds).not.toEqual(performance.value.catalogueIds)
})

function signedSearch(recordings: unknown[], pages: unknown[], canCreate = true) {
  const requests: string[] = []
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
    const page = await pages.shift()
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
