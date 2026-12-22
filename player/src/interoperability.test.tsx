// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import {
  a,
  aFirst,
  aLast,
  aOnly,
  artist,
  b,
  badMix,
  cases,
  confirmed,
  conventional,
  direct,
  exact,
  handle,
  masters,
  mb,
  numericDomain,
  recordingUri,
  release,
  repository,
  type Scenario,
  track,
} from '../../interop/fixtures'
import App from './App'
import { discover } from './discovery'
import { loadLibrary } from './library'
import { preference } from './videos'

vi.mock('./discovery', () => ({ discover: vi.fn() }))
vi.mock('./Embed', () => ({ Embed: ({ id }: { id: string }) => <span>{id}</span> }))

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.resetAllMocks()
  vi.unstubAllGlobals()
})

test.each([...cases, numericDomain.mcpAndPlayer])('Side A library · $name', async (scenario) => {
  const repo = repository(scenario)
  vi.stubGlobal('fetch', repo.request)
  const { Artists, Releases, Tracks } = await loadLibrary(handle)
  repo.verify()
  const expected = (collection: string) => ({
    saves: scenario.kept
      .filter(({ value }) => value.$type === collection)
      .map(({ uri, value }) => ({ uri, value })),
    skipped: scenario.skipped.filter(({ value }) => value.$type === collection).length,
    interrupted: false,
  })
  expect(Artists).toEqual(expected(artist))
  expect(Releases).toEqual(expected(release))
  expect(Tracks).toEqual(expected(track))
  if (import.meta.env.MODE === 'interop' && scenario === numericDomain.mcpAndPlayer) {
    console.log(
      Tracks.saves.map(({ value }) => value.title),
      '· skipped',
      Tracks.skipped,
    )
  }
})

async function selectTrack(scenario: Scenario) {
  const repo = repository(scenario)
  vi.stubGlobal('fetch', repo.request)
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => callback(0))
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  render(<App />)
  fireEvent.click(screen.getByText(/Open library/))
  const title = String(scenario.kept[0].value.title)
  const row = await screen.findByText(title, { selector: 'button strong' })
  expect(discover).not.toHaveBeenCalled()
  fireEvent.click(row)
  const player = within(screen.getByRole('region', { name: 'Track player' }))
  player.getByRole('heading', { name: title })
  return { player, verify: repo.verify }
}

test.each([aOnly, aFirst, aLast, conventional, badMix, direct])(
  'Side A selection · $name',
  async (scenario) => {
    vi.mocked(discover).mockResolvedValue([])
    const { player, verify } = await selectTrack(scenario)
    const { uri, value } = scenario.kept[0]
    if (value.catalogueIds?.includes(a)) {
      player.getByText(uri)
      player.getByText(a)
      player.getByText('The Tide Tables · Low Water')
    }
    if (scenario === direct) {
      player.getByText(uri)
      player.getByText(recordingUri)
    }
    if (value.catalogueIds?.includes(mb)) {
      await player.findByText(/No YouTube streaming links/)
      expect(discover).toHaveBeenCalledExactlyOnceWith(exact)
    } else {
      player.getByText(/no MusicBrainz recording ID/)
      expect(discover).not.toHaveBeenCalled()
    }
    if (scenario === badMix) {
      expect(screen.getByRole('alert').textContent).toContain(
        'Skipped invalid or repeated saves (1)',
      )
      expect(screen.queryByText('North Pier')).toBeNull()
    }
    verify()
    if (import.meta.env.MODE === 'interop') {
      console.log(
        scenario.name,
        '·',
        player.getByRole('heading').textContent,
        '·',
        player.getByRole('status').textContent,
      )
      if (scenario === aOnly)
        console.log(player.getByText(uri).textContent, '\n' + player.getByText(a).textContent)
      for (const [id] of vi.mocked(discover).mock.calls) console.log('Stubbed discovery', id)
      if (scenario === badMix) console.log(screen.getByRole('alert').textContent)
    }
  },
)

test('a preference follows the listener address across ID changes and stays off the remaster', async () => {
  const first = await selectTrack(masters)
  const video = 'abcdefghijk'
  fireEvent.change(first.player.getByLabelText('YouTube video link'), {
    target: { value: 'https://youtu.be/' + video },
  })
  fireEvent.click(first.player.getByText('Use link'))
  fireEvent.click(first.player.getByText('Prefer this video'))
  expect(preference(confirmed.uri).id).toBe(video)
  expect(preference(a).id).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /2030 Remaster/ }))
  const remaster = within(screen.getByRole('region', { name: 'Track player' }))
  remaster.getByText(masters.kept[1].uri)
  remaster.getByText(b)
  expect(remaster.queryByText(a)).toBeNull()
  expect(remaster.queryByText(video)).toBeNull()
  first.verify()
  cleanup()
  const mixed = await selectTrack(aLast)
  mixed.player.getByText('Preferred in this browser')
  mixed.player.getByText(video)
  expect(discover).not.toHaveBeenCalled()
  mixed.verify()
})
