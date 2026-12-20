// @vitest-environment jsdom
import { parseCatalogueId } from './library/catalogue'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { testAccount } from './session/testAccount'
import { parseResults } from './search/musicbrainz'
import { track } from './search/recordingFixtures'
import { App } from './App'
import { LibraryReaderContext } from './LibraryReaderContext'
import type { LibraryReader } from './library/LibraryReader'
import { pdsLibraryReader } from './reader/pdsLibraryReader'
import { loadExamples } from './library/examples'
import { loadRepository } from './reader/repository'

const oauth = vi.hoisted(() => ({
  init: vi.fn(),
  signInRedirect: vi.fn(),
  revoke: vi.fn(),
  dispose: vi.fn(),
}))
vi.mock('./session/oauth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./session/oauth')>()),
  createClient: async () => oauth,
}))

vi.mock('./reader/identity', () => ({
  resolveIdentity: async (handle: string) => ({
    handle,
    did: handle.startsWith('did:') ? handle : 'did:web:' + handle,
    pds: 'https://pds.test',
  }),
}))
vi.mock('./reader/repository', () => ({ loadRepository: vi.fn() }))

const read = vi.mocked(loadRepository)
const examples = { saves: loadExamples(), warnings: [] }

afterEach(() => {
  cleanup()
  read.mockReset()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

async function lookup(handle: string) {
  fireEvent.change(screen.getByLabelText('Handle or DID'), { target: { value: handle } })
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Load library' }))
  })
}

test('search filters the loaded library by artist credit', async () => {
  read.mockResolvedValueOnce(examples)
  render(<App examples={examples} />)
  await lookup('listener.test')
  screen.getByRole('heading', { name: 'listener.test' })
  screen.getByText('North Pier')
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'queen' } })
  screen.getByText('Bohemian Rhapsody')
  expect(screen.queryByText('North Pier')).toBeNull()
})

test('returning to examples cancels a lookup and ignores late errors', async () => {
  let fail!: (error: Error) => void
  read.mockReturnValueOnce(
    new Promise((_, reject) => {
      fail = reject
    }),
  )
  render(<App examples={examples} />)
  await lookup('slow.test')
  screen.getByRole('status')
  fireEvent.click(screen.getByRole('button', { name: 'Local examples' }))
  expect(read.mock.calls[0][1].aborted).toBe(true)
  await act(async () => fail(new Error('late failure')))
  expect(screen.queryByRole('alert')).toBeNull()
  screen.getByText('North Pier')
})

test('a slow response cannot replace a newer library', async () => {
  let finish!: (result: typeof examples) => void
  read
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    .mockResolvedValueOnce({ saves: [], warnings: [] })
  render(<App examples={examples} />)
  await lookup('slow.test')
  await lookup('fast.test')
  expect(read.mock.calls[0][1].aborted).toBe(true)
  await act(async () => finish(examples))
  screen.getByRole('heading', { name: 'fast.test' })
  expect(screen.queryByText('North Pier')).toBeNull()
})

test('a successful retry clears the previous error', async () => {
  read.mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(examples)
  render(<App examples={examples} />)
  await lookup('listener.test')
  expect(screen.getByRole('alert').textContent).toContain('Offline')
  await lookup('listener.test')
  expect(screen.queryByRole('alert')).toBeNull()
  screen.getByRole('heading', { name: 'listener.test' })
})

const createScope = 'repo:uk.co.jedthompson.music.library.track?action=create'

test('the old recording grant does not enable track saves', async () => {
  const scope = 'atproto repo:uk.co.jedthompson.music.library.recording?action=create'
  oauth.init.mockResolvedValueOnce({
    session: { sub: testAccount.did, getTokenInfo: async () => ({ scope }) },
  })
  render(<App examples={examples} />)
  await screen.findByText('Create-only track scope missing.')
  screen.getByRole('heading', { name: 'Releases 1' })
  screen.getByRole('heading', { name: 'Tracks 2' })
  screen.getByText('Sign out and sign in again to request track creation.')
})

test('membership checks the signed-in DID even while browsing an empty foreign library', async () => {
  oauth.init.mockResolvedValueOnce({
    session: { sub: testAccount.did, getTokenInfo: async () => ({ scope: createScope }) },
  })
  const track = examples.saves.find(
    (save) => save.value.$type.endsWith('.track') && save.value.catalogueIds,
  )!
  vi.stubGlobal('fetch', async () =>
    Response.json({
      recordings: [
        { title: 'Bohemian Rhapsody', id: parseCatalogueId(track.value.catalogueIds![0]).id },
      ],
    }),
  )
  read.mockResolvedValueOnce({ saves: [], warnings: [] }).mockResolvedValueOnce(examples)
  render(<App examples={examples} />)
  await screen.findByText('Create-only track scope granted.')
  await lookup('listener.test')
  fireEvent.click(screen.getByText('Find a track'))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Bohemian Rhapsody' } })
  fireEvent.click(screen.getByText('Search MusicBrainz'))
  await screen.findByText('✓ In library')
  expect(read.mock.calls[1][0].did).toBe(testAccount.did)
  expect(read.mock.calls[1][2]).toBe('track')
  screen.getByRole('heading', { name: 'listener.test' })
  expect(screen.queryByText('Add to library')).toBeNull()
})

test('requests identification and track creation only', async () => {
  oauth.signInRedirect.mockRejectedValueOnce(new Error('cancelled'))
  await act(async () => {
    render(<App examples={examples} />)
  })
  fireEvent.click(screen.getByText('Sign in with test account'))
  await screen.findByRole('alert')
  expect(oauth.signInRedirect).toHaveBeenCalledWith(testAccount.handle, {
    scope: 'atproto ' + createScope,
  })
  screen.getByText('North Pier')
})

test('restoring and ending a session leaves public browsing independent', async () => {
  oauth.init.mockResolvedValueOnce({
    session: { sub: testAccount.did, getTokenInfo: async () => ({ scope: 'atproto' }) },
  })
  read.mockResolvedValue(examples)
  render(<App examples={examples} />)
  await screen.findByText('Create-only track scope missing.')
  expect(read).not.toHaveBeenCalled()
  await act(async () => {
    fireEvent.click(screen.getByText('View my library'))
  })
  expect(read.mock.calls[0][0].did).toBe(testAccount.did)
  await lookup('listener.test')
  screen.getByText(testAccount.did)
  fireEvent.click(screen.getByText('Sign out'))
  await screen.findByText('Sign in with test account')
  expect(screen.queryByText('atproto')).toBeNull()
  expect(oauth.revoke).toHaveBeenCalledWith(testAccount.did)
  screen.getByRole('heading', { name: 'listener.test' })
})

test('shows the actual scopes returned by the provider after sign-in', async () => {
  const scope = createScope + ' atproto'
  oauth.init.mockResolvedValueOnce({
    session: { sub: testAccount.did, getTokenInfo: async () => ({ scope }) },
    state: null,
  })
  render(<App examples={examples} />)
  await screen.findByText('Create-only track scope granted.')
  screen.getByText(scope)
})

test('rejects and revokes a different account on callback', async () => {
  oauth.init.mockResolvedValueOnce({ session: { sub: 'did:web:other.test' }, state: null })
  render(<App examples={examples} />)
  await screen.findByRole('alert')
  expect(oauth.revoke).toHaveBeenCalledWith('did:web:other.test')
  expect(screen.queryByText('Sign out')).toBeNull()
})

test('a failed session restore still allows public lookup', async () => {
  oauth.init.mockRejectedValueOnce(new Error('expired'))
  read.mockResolvedValueOnce(examples)
  render(<App examples={examples} />)
  await screen.findByRole('alert')
  await lookup('listener.test')
  screen.getByRole('heading', { name: 'listener.test' })
})

const empty = { saves: [], warnings: [] }

async function findRadiohead(reader: LibraryReader = pdsLibraryReader) {
  const fetchHandler = vi.fn()
  oauth.init.mockResolvedValueOnce({
    session: {
      sub: testAccount.did,
      getTokenInfo: async () => ({ scope: createScope }),
      fetchHandler,
    },
  })
  vi.stubGlobal('fetch', async () => Response.json({ recordings: [track] }))
  read.mockResolvedValue(empty)
  render(
    <LibraryReaderContext value={reader}>
      <App examples={examples} />
    </LibraryReaderContext>,
  )
  await screen.findByText('Create-only track scope granted.')
  fireEvent.click(screen.getByText('Find a track'))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: track.title } })
  fireEvent.click(screen.getByText('Search MusicBrainz'))
  const publish = await screen.findByText('Add to library')
  expect(fetchHandler).not.toHaveBeenCalled()
  function savedTrack() {
    const { collection, rkey, record: value } = JSON.parse(fetchHandler.mock.calls[0][1].body)
    const key = collection + '/' + rkey
    return { key, value, source: { uri: 'at://' + testAccount.did + '/' + key, cid: 'confirmed' } }
  }
  return { fetchHandler, savedTrack, publish }
}

test('a custom reader supplies browsing and search while publishing still checks the PDS', async () => {
  const identity = { did: 'did:web:listener.test', handle: 'listener.test' }
  const reader = {
    loadLibrary: vi.fn(async () => ({ ...empty, identity })),
    loadTracks: vi.fn(async () => ({ saves: [], status: 'complete' as const })),
  }
  const { publish, savedTrack } = await findRadiohead(reader)
  await lookup(identity.handle)
  screen.getByRole('heading', { name: identity.handle })
  expect(reader.loadLibrary).toHaveBeenCalledWith(identity.handle, expect.any(AbortSignal))
  expect(reader.loadTracks).toHaveBeenCalledWith(testAccount.did, expect.any(AbortSignal))
  expect(read).not.toHaveBeenCalled()

  read
    .mockResolvedValueOnce(empty)
    .mockImplementationOnce(async () => ({ saves: [savedTrack()], warnings: [] }))
  fireEvent.click(publish)
  await screen.findByText('Public save verified.')
  expect(reader.loadTracks).toHaveBeenCalledTimes(1)
  expect(read).toHaveBeenCalledTimes(2)
})

test('posts the selected track once and verifies it publicly even after a lost response', async () => {
  const { fetchHandler, savedTrack, publish } = await findRadiohead()
  read
    .mockResolvedValueOnce(empty)
    .mockImplementationOnce(async () => ({ saves: [savedTrack()], warnings: [] }))
  fetchHandler.mockRejectedValueOnce(new Error('timeout'))
  fireEvent.click(publish)
  fireEvent.click(publish)
  await screen.findByText('Public save verified.')
  const save = savedTrack()
  expect(save.value).toEqual({
    ...parseResults({ recordings: [track] }).matches[0].value,
    savedAt: expect.any(String),
  })
  expect(save.key).toMatch(/^uk\.co\.jedthompson\.music\.library\.track\/[a-z2-7]{13}$/)
  fireEvent.click(screen.getByText('Preview save'))
  screen.getByText('CID · confirmed')
  screen.getByText('✓ In library')
  expect(screen.queryByText('Add to library')).toBeNull()
  expect(fetchHandler).toHaveBeenCalledTimes(1)
  const [path, options] = fetchHandler.mock.calls[0]
  expect(path).toBe('/xrpc/com.atproto.repo.createRecord')
  expect(options.method).toBe('POST')
  expect(JSON.parse(options.body)).toEqual({
    repo: testAccount.did,
    collection: save.value.$type,
    rkey: save.key.split('/')[1],
    record: save.value,
  })
})

test('incomplete checks and a new match before adding both prevent a write', async () => {
  const { fetchHandler, publish } = await findRadiohead()
  const other = { key: 'different', value: parseResults({ recordings: [track] }).matches[0].value }
  read
    .mockResolvedValueOnce({ ...empty, warnings: ['invalid'] })
    .mockResolvedValueOnce({ saves: [other], warnings: [] })
  fireEvent.click(publish)
  await screen.findByText(/No write sent/)
  fireEvent.click(publish)
  await screen.findByText(/Already saved/)
  expect(fetchHandler).not.toHaveBeenCalled()
})

test('an unverified save retries with the same key and date and detects a conflicting record', async () => {
  const { fetchHandler, savedTrack, publish } = await findRadiohead()

  read
    .mockResolvedValueOnce(empty)
    .mockResolvedValueOnce(empty)
    .mockResolvedValueOnce(empty)
    .mockImplementationOnce(async () => {
      const save = savedTrack()
      return { saves: [{ ...save, value: { ...save.value, title: 'Changed' } }], warnings: [] }
    })
  fetchHandler.mockResolvedValue(Response.json({}))
  fireEvent.click(publish)
  fireEvent.click(await screen.findByText('Retry public save'))
  await screen.findByText(/different record/)
  expect(fetchHandler.mock.calls[1][1].body).toBe(fetchHandler.mock.calls[0][1].body)
  expect(screen.queryByText('Retry public save')).toBeNull()
})

test('a delayed public save is recognised before retrying the request', async () => {
  const { fetchHandler, savedTrack, publish } = await findRadiohead()
  read
    .mockResolvedValueOnce(empty)
    .mockRejectedValueOnce(new Error('offline'))
    .mockImplementationOnce(async () => ({ saves: [savedTrack()], warnings: [] }))
  fetchHandler.mockResolvedValue(Response.json({}))
  fireEvent.click(publish)
  fireEvent.click(await screen.findByText('Retry public save'))
  await screen.findByText('Public save verified.')
  expect(fetchHandler).toHaveBeenCalledTimes(1)
})

test.each([testAccount.did, 'listener.test'])(
  'updates only the signed-in library while viewing %s',
  async (account) => {
    const { fetchHandler, savedTrack, publish } = await findRadiohead()
    read.mockResolvedValueOnce(examples)
    await lookup(account)
    fireEvent.click(screen.getByText('Preview save'))
    expect(fetchHandler).not.toHaveBeenCalled()
    const tracks = examples.saves.filter((save) => save.value.$type.endsWith('.track'))
    read
      .mockResolvedValueOnce({ saves: tracks, warnings: [] })
      .mockImplementationOnce(async () => ({ saves: [savedTrack(), ...tracks], warnings: [] }))
    fetchHandler.mockResolvedValueOnce(Response.json({}))
    fireEvent.click(publish)
    await screen.findByText('Public save verified.')
    screen.getByRole('heading', { name: account === testAccount.did ? 'Tracks 3' : 'Tracks 2' })
    screen.getByRole('heading', { name: 'Releases 1' })
    screen.getByRole('heading', { name: 'Artists 1' })
    expect(fetchHandler).toHaveBeenCalledTimes(1)
  },
)
