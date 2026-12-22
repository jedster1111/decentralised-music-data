// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { YouTube } from './YouTube'
import { collections, type Track } from '../library/library'
import { preference, remember } from './videos'
import { discover } from './discovery'

vi.mock('./discovery', () => ({ discover: vi.fn() }))

const recording = '01234567-89ab-cdef-0123-456789abcdef'
const save: { uri: string; value: Track } = {
  uri: 'at://did:plc:listener/' + collections.track.$type + '/3jzfcijpj2z2c',
  value: {
    $type: collections.track.$type,
    title: 'Unseen track',
    artistCredits: [{ name: 'One', joinPhrase: ' & ' }, { name: 'Two' }],
    catalogueIds: ['musicbrainz.org:' + recording],
  },
}
const first = 'abcdefghijk'
const second = '12345678901'

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.resetAllMocks()
})

function paste(input: string) {
  fireEvent.change(screen.getByLabelText('YouTube video link'), { target: { value: input } })
  fireEvent.click(screen.getByText('Use link'))
}
function expectVideo(id: string) {
  return waitFor(() =>
    expect(screen.getByTitle('YouTube player').getAttribute('src')).toBe(
      'https://www.youtube.com/embed/' + id + '?playsinline=1',
    ),
  )
}

it('discovers a new recording, previews alternatives on demand and only saves an explicit preference', async () => {
  vi.mocked(discover).mockResolvedValue([first, second])
  render(<YouTube save={save} />)
  expect(discover).toHaveBeenCalledWith(recording)
  await expectVideo(first)
  fireEvent.click(screen.getByText('Match 2'))
  await expectVideo(second)
  expect(preference(save.uri).id).toBeNull()
  fireEvent.click(screen.getByText('Prefer this video'))
  expect(preference(save.uri).id).toBe(second)
  expect(preference(save.uri + 'x').id).toBeNull()
})

it('persists, replaces and clears a local choice before returning to single-match discovery', async () => {
  vi.mocked(discover).mockResolvedValue([first])
  remember(save.uri, second)
  const view = render(<YouTube save={save} />)
  await expectVideo(second)
  expect(discover).not.toHaveBeenCalled()
  const frame = screen.getByTitle('YouTube player')
  fireEvent.click(screen.getByText('Retry video'))
  expect(screen.getByTitle('YouTube player')).not.toBe(frame)
  expect(screen.getByText('YouTube ↗').getAttribute('href')).toContain(second)
  paste('https://youtu.be/' + first + '?t=5')
  await expectVideo(first)
  expect(preference(save.uri).id).toBe(second)
  fireEvent.click(screen.getByText('Replace preferred video'))
  view.unmount()
  render(<YouTube save={save} />)
  await expectVideo(first)
  expect(screen.getByText('Preferred in this browser')).toBeDefined()
  expect(discover).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('Clear preference'))
  await screen.findByText('MusicBrainz recording')
  expect(preference(save.uri).id).toBeNull()
  expect(discover).toHaveBeenCalledOnce()
})

it('supports search and a manual preview without a recording ID', async () => {
  render(<YouTube save={{ ...save, value: { ...save.value, catalogueIds: undefined } }} />)
  expect(discover).not.toHaveBeenCalled()
  expect(screen.getByRole('status').textContent).toContain('no MusicBrainz')
  const link = screen.getByText(/Search YouTube/).getAttribute('href')!
  expect(new URL(link).searchParams.get('search_query')).toBe('One & Two Unseen track')
  paste('https://example.com/watch?v=' + first)
  expect(screen.getByRole('alert')).toBeDefined()
  expect(screen.queryByTitle('YouTube player')).toBeNull()
  paste('https://youtu.be/' + second)
  await expectVideo(second)
  expect(screen.getByText('Pasted link')).toBeDefined()
})

it('allows retry on failure and keeps manual playback available on no match', async () => {
  vi.mocked(discover).mockRejectedValueOnce(new Error('Service busy')).mockResolvedValueOnce([])
  render(<YouTube save={save} />)
  fireEvent.click(await screen.findByText('Retry lookup'))
  await screen.findByText(/No YouTube/)
  paste('https://youtu.be/' + first)
  await expectVideo(first)
})

it('replaces a previous lookup error with an empty result after clearing a preference', async () => {
  vi.mocked(discover).mockRejectedValueOnce(new Error('MusicBrainz busy')).mockResolvedValueOnce([])
  render(<YouTube save={save} />)
  await screen.findByText('Retry lookup')
  paste('https://youtu.be/' + first)
  await expectVideo(first)
  fireEvent.click(screen.getByText('Prefer this video'))
  fireEvent.click(screen.getByText('Clear preference'))
  await screen.findByText(/No YouTube/)
  expect(screen.queryByText('Retry lookup')).toBeNull()
  expect(discover).toHaveBeenCalledTimes(2)
})

it('does not let a late discovery override a pasted video', async () => {
  let finish!: (videos: string[]) => void
  const pending = new Promise<string[]>((resolve) => {
    finish = resolve
  })
  vi.mocked(discover).mockReturnValue(pending)
  render(<YouTube save={save} />)
  paste('https://youtu.be/' + second)
  await expectVideo(second)
  await act(async () => finish([first]))
  await expectVideo(second)
  expect(screen.getAllByTitle('YouTube player')).toHaveLength(1)
})

it('ignores a malformed local preference and reports a storage failure without losing the preview', async () => {
  localStorage.setItem('player.video.' + save.uri, 'https://example.com')
  vi.mocked(discover).mockResolvedValue([first])
  render(<YouTube save={save} />)
  await expectVideo(first)
  expect(screen.getByRole('alert').textContent).toContain('Invalid local preference')
  const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Storage unavailable')
  })
  try {
    fireEvent.click(screen.getByText('Prefer this video'))
    expect(screen.getByRole('alert').textContent).toContain('Couldn’t update')
    expect(screen.getByText('MusicBrainz recording')).toBeDefined()
  } finally {
    write.mockRestore()
  }
})

it('prefers an artist video to discovery and keeps a local choice specific to the listener save', async () => {
  const a = render(<YouTube save={save} published={[first]} />)
  await expectVideo(first)
  expect(discover).not.toHaveBeenCalled()
  paste('https://youtu.be/' + second)
  fireEvent.click(screen.getByText('Prefer this video'))
  a.unmount()
  render(<YouTube save={{ ...save, uri: save.uri + 'b' }} published={[first]} />)
  await expectVideo(first)
  expect(preference(save.uri).id).toBe(second)
  expect(discover).not.toHaveBeenCalled()
})
