// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { RecordingSearch } from './RecordingSearch'
import { parseResults, rankRecordings } from './musicbrainz'
import nude from './nude.test.json'
import pixies from './pixies.test.json'

const id = 'f74b48a6-5a60-4b5a-864d-3ecb7e983c31'
const title = 'Weird Fishes/Arpeggi'
const recording = {
  id,
  title,
  'artist-credit': [{ name: 'Radiohead' }],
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
  expect(result.matches[0].value.artistCredit).toBe('A feat. B')
})

test('shows an official appearance ahead of a bootleg without losing the other title', () => {
  const { matches } = parseResults({
    recordings: [
      {
        ...recording,
        releases: [
          { title: 'Unofficial anthology', status: 'Bootleg' },
          { title: 'In Rainbows', status: 'Official' },
        ],
      },
    ],
  })
  expect(matches[0].lead?.title).toBe('In Rainbows')
  expect(matches[0].others).toEqual(['Unofficial anthology'])
})

function enter() {
  render(<RecordingSearch />)
  fireEvent.click(screen.getByText('Find a recording'))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: title } })
  fireEvent.change(screen.getByLabelText('Artist (optional)'), { target: { value: 'Radiohead' } })
  return screen.getByText('Search MusicBrainz')
}

test('only submit searches, then preview locally with no write or lookup', async () => {
  const request = vi.fn(async (_url: string) =>
    Response.json({ count: 37, recordings: [recording] }),
  )
  vi.stubGlobal('fetch', request)
  const submit = enter()
  expect(request).not.toHaveBeenCalled()
  fireEvent.click(submit)
  fireEvent.click(submit)
  fireEvent.click(await screen.findByText('Preview record'))
  screen.getByText(/Showing 1 of 37 matches/)
  expect(screen.queryByText('Show more')).toBeNull()
  screen.getByText('5:18')
  screen.getByText('2007')
  screen.getByText('Album')
  screen.getByText('In Rainbows')
  fireEvent.click(screen.getByText('Also appears on 1 other title'))
  screen.getByText('Hits')
  expect(JSON.parse(document.querySelector('pre')!.textContent!)).toEqual({
    $type: 'uk.co.jedthompson.music.library.recording',
    title,
    artistCredit: 'Radiohead',
    references: [{ catalogue: 'musicbrainz.org', id }],
  })
  fireEvent.click(screen.getByText('Hide preview'))
  expect(request).toHaveBeenCalledTimes(1)
  expect(request.mock.calls[0][0]).toBe(
    '/api/recordings?title=Weird+Fishes%2FArpeggi&artist=Radiohead',
  )
})

test('preserves recording order and keeps release labels distinct from version notes', () => {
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
      recording,
      { id: 'adb125df-a4dc-446b-987c-9dedd8306363', title, releases: [recording.releases[0]] },
    ],
  })
  expect(matches.map((m) => m.id)).toEqual([liveId, id, 'adb125df-a4dc-446b-987c-9dedd8306363'])
  expect(matches[0].note).toBe('live, London')
  expect(matches[0].lead?.label).toBe('Live · Album')
  expect(matches[0].year).toBeUndefined()
  expect(matches[2].lead?.label).toBe('Compilation · Album')
  expect(matches[2].note).toBe('')
})

test('a remix note survives missing release data without becoming part of the record', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json({ recordings: [{ id, title: 'Example', disambiguation: 'club remix' }] }),
  )
  fireEvent.click(enter())
  await screen.findByText('club remix')
  screen.getByText('Showing 1 match.')
  fireEvent.click(screen.getByText('Preview record'))
  expect(document.querySelector('pre')!.textContent).not.toContain('club remix')
  expect(screen.queryByText('Release')).toBeNull()
})

test('compares all Nude matches locally without changing the selected recording', async () => {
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
  screen.getByText('On 20 official album or single releases')
  fireEvent.click(screen.getAllByText('Preview record')[0])
  const preview = document.querySelector('pre')!.textContent
  expect(preview).toContain(album)
  fireEvent.change(order, { target: { value: 'original' } })
  expect(ids()).toEqual(original)
  expect(document.querySelector('pre')!.textContent).toBe(preview)
  fireEvent.change(order, { target: { value: 'suggested' } })
  expect(ids()[0]).toBe(album)
  expect(request).toHaveBeenCalledTimes(1)
})

test('a missing question mark does not promote the Pixies live recording over Surfer Rosa', () => {
  const { matches } = parseResults(pixies)
  for (const title of ['Where is my mind', 'Where Is My Mind?']) {
    const [first] = rankRecordings(matches, title, 'Pixies')
    expect(first.lead?.title).toBe('Surfer Rosa')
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
  const order = await screen.findByRole('combobox')
  fireEvent.click(screen.getAllByText('Preview record')[0])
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
  const other = { ...base, value: { ...base.value, artistCredit: 'Other' } }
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
  screen.getByText('No recordings found.')
  expect(screen.queryByRole('alert')).toBeNull()
})
