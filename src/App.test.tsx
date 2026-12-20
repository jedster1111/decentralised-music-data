// @vitest-environment jsdom
import { parseCatalogueId } from './library/catalogue'
import nude from './search/nude.test.json'
import { collections, readSave, type Save } from './library/library'
import { requestedScope } from './session/oauth'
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
  await screen.findByText('Track creation missing.')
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
  await screen.findByText('Track creation granted.')
  await lookup('listener.test')
  fireEvent.click(screen.getByText('Find a track, release or artist'))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Bohemian Rhapsody' } })
  fireEvent.click(screen.getByText('Search MusicBrainz'))
  await screen.findByText('✓ In library')
  expect(read.mock.calls[1][0].did).toBe(testAccount.did)
  expect(read.mock.calls[1][2]).toBe('track')
  screen.getByRole('heading', { name: 'listener.test' })
  expect(screen.queryByText('Add to library')).toBeNull()
})

test('requests identification and track creation, update and deletion only', async () => {
  oauth.signInRedirect.mockRejectedValueOnce(new Error('cancelled'))
  await act(async () => {
    render(<App examples={examples} />)
  })
  fireEvent.click(screen.getByText('Sign in with test account'))
  await screen.findByRole('alert')
  expect(oauth.signInRedirect).toHaveBeenCalledWith(testAccount.handle, {
    scope:
      'atproto ' +
      createScope +
      ' repo:uk.co.jedthompson.music.library.track?action=update repo:uk.co.jedthompson.music.library.track?action=delete repo:uk.co.jedthompson.music.library.release?action=create repo:uk.co.jedthompson.music.library.release?action=delete repo:uk.co.jedthompson.music.library.artist?action=create repo:uk.co.jedthompson.music.library.artist?action=delete',
  })
  screen.getByText('North Pier')
})

test('restoring and ending a session leaves public browsing independent', async () => {
  oauth.init.mockResolvedValueOnce({
    session: { sub: testAccount.did, getTokenInfo: async () => ({ scope: 'atproto' }) },
  })
  read.mockResolvedValue(examples)
  render(<App examples={examples} />)
  await screen.findByText('Track creation missing.')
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
  await screen.findByText('Track creation granted.')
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

async function findRadiohead(reader: LibraryReader = pdsLibraryReader, scope = createScope) {
  const fetchHandler = vi.fn()
  oauth.init.mockResolvedValueOnce({
    session: {
      sub: testAccount.did,
      getTokenInfo: async () => ({ scope }),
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
  await screen.findByText('Track creation granted.')
  fireEvent.click(screen.getByText('Find a track, release or artist'))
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
    loadCollection: vi.fn(async () => ({ saves: [], status: 'complete' as const })),
  }
  const { publish, savedTrack } = await findRadiohead(reader)
  await lookup(identity.handle)
  screen.getByRole('heading', { name: identity.handle })
  expect(reader.loadLibrary).toHaveBeenCalledWith(identity.handle, expect.any(AbortSignal))
  expect(reader.loadCollection).toHaveBeenCalledWith(
    testAccount.did,
    'track',
    expect.any(AbortSignal),
  )
  expect(read).not.toHaveBeenCalled()

  read
    .mockResolvedValueOnce(empty)
    .mockImplementationOnce(async () => ({ saves: [savedTrack()], warnings: [] }))
  fireEvent.click(publish)
  await screen.findByText('Public save verified.')
  expect(reader.loadCollection).toHaveBeenCalledTimes(1)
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

const recording = nude.recordings.find((item) => item.length === 255386)!
const rkey = '3n54hdyhr4s2k'
const original = {
  ...parseResults({ recordings: [recording] }).matches[0].value,
  savedAt: '2026-12-20T16:35:23.431Z',
  extra: { listener: 'keep me' },
  catalogueIds: ['musicbrainz.org:' + recording.id, 'catalogue.example:track:42'],
  release: {
    title: 'In Rainbows',
    catalogueIds: ['musicbrainz.org:6e335887-60ba-38f0-95af-fae7774336bf'],
  },
}
function stored(value: unknown, cid: string, key = rkey) {
  const save = readSave('track', key, value)
  return { ...save, source: { uri: 'at://' + testAccount.did + '/' + save.key, cid } }
}
const album = stored(original, 'initial')
const saved = { saves: [album], warnings: [] }

async function selectNudeSingle(scope = requestedScope) {
  const fetchHandler = vi.fn()
  oauth.init.mockResolvedValueOnce({
    session: { sub: testAccount.did, getTokenInfo: async () => ({ scope }), fetchHandler },
  })
  vi.stubGlobal('fetch', async () => Response.json({ recordings: [recording] }))
  read.mockResolvedValue(saved)
  render(<App examples={examples} />)
  await screen.findByText('Track creation granted.')
  fireEvent.click(screen.getByText('Find a track, release or artist'))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Nude' } })
  fireEvent.click(screen.getByText('Search MusicBrainz'))
  await screen.findByText('✓ In library')
  fireEvent.change(screen.getByLabelText('Release'), { target: { value: '1' } })
  expect(fetchHandler).not.toHaveBeenCalled()
  return fetchHandler
}

const editButton = 'Change public release to Nude'

test('preview is optional and changing the selection alone never publishes', async () => {
  const fetchHandler = await selectNudeSingle()
  screen.getByText('Saved release · In Rainbows')
  screen.getByText(editButton)
  expect(screen.queryByText('Catalogue preview')).toBeNull()
  fireEvent.click(screen.getByText('Preview save'))
  screen.getByText('CID · initial')
  screen.getByText(editButton)
  fireEvent.click(screen.getByText('Hide preview'))
  fireEvent.change(screen.getByLabelText('Release'), { target: { value: '0' } })
  expect(screen.queryByText(editButton)).toBeNull()
  expect(fetchHandler).not.toHaveBeenCalled()
})

test('updates only the saved release and verifies the new CID even after a timeout', async () => {
  const fetchHandler = await selectNudeSingle()
  fireEvent.click(screen.getByText('View my library'))
  await screen.findByRole('heading', { name: 'Tracks 1' })
  const single = { ...original, release: { title: 'Nude' } }
  read
    .mockResolvedValueOnce(saved)
    .mockResolvedValueOnce({ saves: [stored(single, 'updated')], warnings: [] })
  fetchHandler.mockRejectedValueOnce(new Error('timeout'))
  const button = screen.getByText(editButton)
  fireEvent.click(button)
  fireEvent.click(button)
  await screen.findByText('Public release change verified.')
  expect(fetchHandler).toHaveBeenCalledTimes(1)
  const [path, options] = fetchHandler.mock.calls[0]
  expect(path).toBe('/xrpc/com.atproto.repo.putRecord')
  expect(JSON.parse(options.body)).toEqual({
    repo: testAccount.did,
    collection: original.$type,
    rkey,
    swapRecord: 'initial',
    record: single,
  })
  screen.getByText('Saved release · Nude')
  screen.getByText('✓ In library')
  expect(screen.queryByText(editButton)).toBeNull()
  screen.getByText(/CID updated/, { selector: 'pre' })
})

test('create-only sessions cannot edit a track', async () => {
  await selectNudeSingle(createScope)
  expect(screen.queryByText(editButton)).toBeNull()
  screen.getByText(/request track editing/)
})

test('refreshes a stale result without sending the edit', async () => {
  const fetchHandler = await selectNudeSingle()
  read.mockResolvedValueOnce({
    saves: [stored({ ...original, release: { title: 'Other' } }, 'new')],
    warnings: [],
  })
  fireEvent.click(screen.getByText(editButton))
  await screen.findByText(/This save changed/)
  screen.getByText('Saved release · Other')
  expect(fetchHandler).not.toHaveBeenCalled()
})

test('a concurrent edit after the preflight is shown without retrying', async () => {
  const fetchHandler = await selectNudeSingle()
  fetchHandler.mockResolvedValueOnce(Response.json({ error: 'InvalidSwap' }, { status: 400 }))
  read
    .mockResolvedValueOnce(saved)
    .mockResolvedValueOnce({ saves: [stored({ ...original, title: 'New' }, 'race')], warnings: [] })
  fireEvent.click(screen.getByText(editButton))
  await screen.findByText(/This save changed/)
  fireEvent.click(screen.getByText('Preview save'))
  screen.getByText('CID · race')
  expect(fetchHandler).toHaveBeenCalledTimes(1)
})

test('an incomplete recheck blocks an edit', async () => {
  const fetchHandler = await selectNudeSingle()
  read.mockResolvedValueOnce({ ...saved, warnings: ['invalid'] })
  fireEvent.click(screen.getByText(editButton))
  await screen.findByText(/No edit sent/)
  expect(fetchHandler).not.toHaveBeenCalled()
})

test('clearing the release omits that field and reports unconfirmed readback', async () => {
  const fetchHandler = await selectNudeSingle()
  fetchHandler.mockResolvedValueOnce(Response.json({}))
  fireEvent.change(screen.getByLabelText('Release'), { target: { value: '-1' } })
  fireEvent.click(screen.getByText('Remove release from public track'))
  await screen.findByText(/Edit unconfirmed/)
  expect(JSON.parse(fetchHandler.mock.calls[0][1].body).record).not.toHaveProperty('release')
})

test('edits the selected address when two saves match the recording', async () => {
  const other = stored(original, 'second', '3jzfcijpj2z2d')
  const both = { saves: [album, other], warnings: [] }
  read.mockResolvedValueOnce(both)
  const fetchHandler = await selectNudeSingle()
  read.mockResolvedValueOnce(both).mockResolvedValueOnce({
    saves: [album, stored({ ...original, release: { title: 'Nude' } }, 'updated', '3jzfcijpj2z2d')],
    warnings: [],
  })
  fetchHandler.mockResolvedValueOnce(Response.json({}))
  screen.getByText(other.source.uri)
  fireEvent.click(screen.getAllByText(editButton)[1])
  await screen.findByText('Public release change verified.')
  expect(JSON.parse(fetchHandler.mock.calls[0][1].body)).toMatchObject({
    rkey: '3jzfcijpj2z2d',
    swapRecord: 'second',
  })
  screen.getByText('Saved release · In Rainbows')
})

test.each([{ note: 'keep' }, { catalogueIds: ['other.example:album'] }])(
  'protects additional release data %j',
  async (extra) => {
    const value = { ...original, release: { ...original.release, ...extra } }
    read.mockResolvedValueOnce({ saves: [stored(value, 'extended')], warnings: [] })
    await selectNudeSingle()
    screen.getByText(/extra data/)
    expect(screen.queryByText(editButton)).toBeNull()
  },
)

async function viewSavedTracks(saves: Save[] = [album], scope = requestedScope) {
  const fetchHandler = vi.fn()
  oauth.init.mockResolvedValueOnce({
    session: { sub: testAccount.did, getTokenInfo: async () => ({ scope }), fetchHandler },
  })
  read.mockResolvedValue({ saves, warnings: [] })
  render(<App examples={examples} />)
  fireEvent.click(await screen.findByText('View my library'))
  await screen.findByRole('heading', {
    name: 'Tracks ' + saves.filter((save) => save.value.$type === original.$type).length,
  })
  return fetchHandler
}

function askToRemove(index = 0) {
  const button = screen.getAllByText('Remove from library')[index]
  fireEvent.click(button.closest('details')!.querySelector('summary')!)
  fireEvent.click(button)
  return screen.getByRole('button', { name: 'Confirm removal' })
}

test('removes an unmatched track only after inline confirmation and verifies a lost response', async () => {
  const unmatched = stored({ $type: original.$type, title: 'North Pier' }, 'north')
  const fetchHandler = await viewSavedTracks([unmatched])
  askToRemove()
  fireEvent.click(screen.getByText('Cancel'))
  expect(screen.queryByText('Confirm removal')).toBeNull()
  fireEvent.click(screen.getByText('Remove from library'))
  expect(fetchHandler).not.toHaveBeenCalled()
  read
    .mockResolvedValueOnce({ saves: [unmatched], warnings: [] })
    .mockResolvedValueOnce({ saves: [], warnings: [] })
  fetchHandler.mockRejectedValueOnce(new Error('timeout'))
  const confirm = screen.getByText('Confirm removal')
  fireEvent.click(confirm)
  fireEvent.click(confirm)
  await screen.findByText(/Track removed/)
  screen.getByText(/No saved artists/)
  expect(fetchHandler).toHaveBeenCalledTimes(1)
  const [path, options] = fetchHandler.mock.calls[0]
  expect(path).toBe('/xrpc/com.atproto.repo.deleteRecord')
  expect(JSON.parse(options.body)).toEqual({
    repo: testAccount.did,
    collection: original.$type,
    rkey,
    swapRecord: 'north',
  })
})

test('removing one duplicate keeps membership until the last save disappears', async () => {
  const fetchHandler = await selectNudeSingle()
  const other = stored(original, 'other', '3jzfcijpj2z2d')
  const both = { saves: [album, other], warnings: [] }
  read.mockResolvedValueOnce(both).mockResolvedValueOnce(both).mockResolvedValueOnce(saved)
  fetchHandler.mockResolvedValue(Response.json({}))
  fireEvent.click(screen.getByText('View my library'))
  await screen.findByRole('heading', { name: 'Tracks 2' })
  fireEvent.click(askToRemove(1))
  await screen.findByRole('heading', { name: 'Tracks 1' })
  expect(JSON.parse(fetchHandler.mock.calls[0][1].body)).toMatchObject({
    rkey: '3jzfcijpj2z2d',
    swapRecord: 'other',
  })
  screen.getByText('✓ In library')
  screen.getByText(/CID initial/, { selector: 'pre' })
  read.mockResolvedValueOnce(saved).mockResolvedValueOnce({ saves: [], warnings: [] })
  fireEvent.click(askToRemove())
  await screen.findByText('Add to library')
  expect(screen.queryByText('✓ In library')).toBeNull()
  expect(screen.queryByText(editButton)).toBeNull()
})

test('a stale removal refreshes the save without writing', async () => {
  const fetchHandler = await viewSavedTracks()
  read.mockResolvedValueOnce({ saves: [stored(original, 'changed')], warnings: [] })
  fireEvent.click(askToRemove())
  await screen.findByText(/This save changed/)
  screen.getByText(/CID changed/)
  expect(fetchHandler).not.toHaveBeenCalled()
})

test('an incomplete track check blocks deletion', async () => {
  const fetchHandler = await viewSavedTracks()
  read.mockResolvedValueOnce({ ...saved, warnings: ['invalid'] })
  fireEvent.click(askToRemove())
  await screen.findByText(/No removal sent/)
  expect(fetchHandler).not.toHaveBeenCalled()
})

test('an incomplete readback cannot confirm deletion', async () => {
  const fetchHandler = await viewSavedTracks()
  read.mockResolvedValueOnce(saved).mockResolvedValueOnce({ saves: [], warnings: ['invalid'] })
  fetchHandler.mockResolvedValueOnce(Response.json({}))
  fireEvent.click(askToRemove())
  await screen.findByText(/Removal unconfirmed/)
  screen.getByText(/CID initial/)
  expect(fetchHandler).toHaveBeenCalledTimes(1)
})

test('removal requires delete permission', async () => {
  await viewSavedTracks([album], createScope)
  expect(screen.queryByText('Remove from library')).toBeNull()
  screen.getByText(/request track removal/)
})

test('a delete grant never enables removal in another library or local examples', async () => {
  await viewSavedTracks()
  await lookup('another.test')
  expect(screen.queryByText('Remove from library')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Local examples' }))
  expect(screen.queryByText('Remove from library')).toBeNull()
})

test('removing a delayed save discards its retry key before adding again', async () => {
  const { fetchHandler, savedTrack, publish } = await findRadiohead(
    pdsLibraryReader,
    requestedScope,
  )
  fetchHandler.mockResolvedValue(Response.json({}))
  fireEvent.click(publish)
  await screen.findByText('Retry public save')
  const delayed = { saves: [savedTrack()], warnings: [] }
  read.mockResolvedValueOnce(delayed).mockResolvedValueOnce(delayed).mockResolvedValueOnce(empty)
  fireEvent.click(screen.getByText('View my library'))
  await screen.findByRole('heading', { name: 'Tracks 1' })
  fireEvent.click(askToRemove())
  await screen.findByText(/Track removed/)
  fireEvent.click(screen.getByText('Add to library'))
  await screen.findByText('Retry public save')
  const requests = fetchHandler.mock.calls.map(([, options]) => JSON.parse(options.body))
  expect(requests[1].rkey).toBe(requests[0].rkey)
  expect(requests[2].rkey).not.toBe(requests[0].rkey)
})

test('a concurrent edit during removal keeps the changed record without retrying', async () => {
  const fetchHandler = await viewSavedTracks()
  fetchHandler.mockResolvedValueOnce(Response.json({ error: 'InvalidSwap' }, { status: 400 }))
  read.mockResolvedValueOnce(saved).mockResolvedValueOnce({
    saves: [stored({ ...original, title: 'Other' }, 'new')],
    warnings: [],
  })
  fireEvent.click(askToRemove())
  await screen.findByText(/This save changed/)
  screen.getByText(/CID new/)
  expect(fetchHandler).toHaveBeenCalledTimes(1)
})

test('refreshing my library updates an open search and signing out keeps the public view', async () => {
  await selectNudeSingle()
  read.mockResolvedValueOnce(empty)
  fireEvent.click(screen.getByText('View my library'))
  await screen.findByText('Add to library')
  expect(screen.queryByText('✓ In library')).toBeNull()
  fireEvent.click(screen.getByText('View my library'))
  await screen.findByText('✓ In library')
  expect(read).toHaveBeenCalledTimes(3)
  fireEvent.click(screen.getByText('Sign out'))
  await screen.findByText('Sign in with test account')
  screen.getByRole('heading', { name: 'Tracks 1' })
  expect(screen.queryByText('✓ In library')).toBeNull()
  expect(screen.queryByText('Remove from library')).toBeNull()
  read.mockResolvedValueOnce(empty)
  await lookup(testAccount.did)
  screen.getByText(/No saved artists/)
})

test('a new search refreshes the tracks in my open library', async () => {
  await viewSavedTracks()
  vi.stubGlobal('fetch', async () => Response.json({ recordings: [recording] }))
  read.mockResolvedValueOnce(empty)
  fireEvent.click(screen.getByText('Find a track, release or artist'))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Nude' } })
  fireEvent.click(screen.getByText('Search MusicBrainz'))
  await screen.findByText('Add to library')
  screen.getByText(/No saved artists/)
  expect(screen.queryByText('Remove from library')).toBeNull()
})

test('a slow full lookup cannot replace a verified save with stale tracks', async () => {
  const { publish, savedTrack, fetchHandler } = await findRadiohead()
  let finish!: (result: typeof examples) => void
  read.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve
    }),
  )
  await lookup(testAccount.did)
  read
    .mockResolvedValueOnce(empty)
    .mockImplementationOnce(async () => ({ saves: [savedTrack()], warnings: [] }))
  fetchHandler.mockResolvedValueOnce(Response.json({}))
  fireEvent.click(publish)
  await screen.findByText('Public save verified.')
  await act(async () => finish(examples))
  screen.getByRole('heading', { name: 'Tracks 1' })
  screen.getByRole('heading', { name: 'Artists 1' })
  screen.getByText('✓ In library')
  expect(screen.queryByText('North Pier')).toBeNull()
})

test('a pending removal prevents an edit from starting in search', async () => {
  const fetchHandler = await selectNudeSingle()
  fireEvent.click(screen.getByText('View my library'))
  await screen.findByRole('heading', { name: 'Tracks 1' })
  let finish!: (result: typeof saved) => void
  read
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    .mockResolvedValueOnce(empty)
  fetchHandler.mockResolvedValueOnce(Response.json({}))
  fireEvent.click(askToRemove())
  const edit = screen.getByText(editButton)
  expect(edit.hasAttribute('disabled')).toBe(true)
  fireEvent.click(edit)
  expect(fetchHandler).not.toHaveBeenCalled()
  await act(async () => finish(saved))
  await screen.findByText('Add to library')
  expect(fetchHandler).toHaveBeenCalledTimes(1)
  expect(fetchHandler.mock.calls[0][0]).toContain('deleteRecord')
})

test('an incomplete track refresh does not imply an empty library or enable adding', async () => {
  await viewSavedTracks()
  vi.stubGlobal('fetch', async () => Response.json({ recordings: [recording] }))
  read.mockResolvedValueOnce({ saves: [], warnings: ['Invalid track'] })
  fireEvent.click(screen.getByText('Find a track, release or artist'))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Nude' } })
  fireEvent.click(screen.getByText('Search MusicBrainz'))
  await screen.findByText('Retry check')
  screen.getByText(/Some tracks could not be loaded/)
  expect(screen.queryByText(/No saved artists/)).toBeNull()
  expect(screen.queryByText('Add to library')).toBeNull()
  fireEvent.click(screen.getByText('Retry check'))
  await screen.findByText('✓ In library')
  screen.getByRole('heading', { name: 'Tracks 1' })
  expect(screen.queryByText(/Some tracks could not be loaded/)).toBeNull()
})

test('an unrelated track at a pending address blocks another add on library refresh', async () => {
  const { fetchHandler, savedTrack, publish } = await findRadiohead()
  fetchHandler.mockResolvedValueOnce(Response.json({}))
  fireEvent.click(publish)
  await screen.findByText('Retry public save')
  read.mockResolvedValueOnce({ saves: [{ ...savedTrack(), value: album.value }], warnings: [] })
  await lookup(testAccount.did)
  screen.getByText(/different record/)
  expect(screen.queryByText('Add to library')).toBeNull()
  expect(screen.queryByText('Retry public save')).toBeNull()
  expect(fetchHandler).toHaveBeenCalledTimes(1)
})

const group = {
  id: parseCatalogueId(original.release.catalogueIds[0]).id,
  title: 'In Rainbows',
  'primary-type': 'Album',
  'first-release-date': '2007-10-10',
  'artist-credit': [{ name: 'Radiohead', artist: { id: 'a74b1b7f-71a5-4011-9441-d0b5e4122711' } }],
  releases: [{ id: '0383dadf-2a4e-4d10-a46a-e9e041da8eb3' }],
}
const releaseType = 'uk.co.jedthompson.music.library.release'
const releaseExample = examples.saves.find((save) => save.value.$type === releaseType)!
const savedRelease = {
  ...releaseExample,
  source: { uri: 'at://' + testAccount.did + '/' + releaseExample.key, cid: 'album' },
}

async function findRelease(scope = requestedScope, existing = false) {
  const request = vi.fn(async (_url: string) =>
    Response.json({ 'release-groups': [group, { ...group, id: 'bad' }] }),
  )
  vi.stubGlobal('fetch', request)
  const fetchHandler = await viewSavedTracks([album], scope)
  read.mockResolvedValue({ saves: existing ? [savedRelease] : [], warnings: [] })
  fireEvent.click(screen.getByText('Find a track, release or artist'))
  fireEvent.change(screen.getByRole('combobox', { name: 'Find' }), { target: { value: 'release' } })
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: group.title } })
  fireEvent.click(screen.getByText('Search MusicBrainz'))
  fireEvent.click(await screen.findByText('Preview save'))
  expect(request.mock.calls[0][0]).toBe('/api/release-groups?title=In+Rainbows&artist=')
  expect(read.mock.calls.at(-1)?.[2]).toBe('release')
  expect(fetchHandler).not.toHaveBeenCalled()
  return fetchHandler
}

test('saves a release group independently and removes just that save, keeping Nude', async () => {
  const write = await findRelease()
  screen.getByText(/Skipped 1 invalid/)
  screen.getByText('Album · 2007')
  const preview = JSON.parse(document.querySelector('article pre')!.textContent!)
  expect(preview).toEqual({ ...releaseExample.value, savedAt: undefined })
  await checkAddAndRemove('release', write, preview)
  expect(document.querySelector('section.track pre')!.textContent).toContain(group.id)
})

async function checkAddAndRemove(
  kind: 'artist' | 'release',
  write: Awaited<ReturnType<typeof viewSavedTracks>>,
  preview: Save['value'],
) {
  const label = kind === 'artist' ? 'Artist' : 'Release'
  read.mockResolvedValueOnce(empty).mockImplementationOnce(async () => {
    const { rkey, record } = JSON.parse(write.mock.calls[0][1].body)
    const save = readSave(kind, rkey, record)
    return {
      saves: [
        { ...save, source: { uri: 'at://' + testAccount.did + '/' + save.key, cid: 'created' } },
      ],
      warnings: [],
    }
  })
  write.mockResolvedValue(Response.json({}))
  fireEvent.click(screen.getByText('Add to library'))
  await screen.findByText('Public save verified.')
  screen.getByText('✓ In library')
  screen.getByRole('heading', { name: label + 's 1' })
  const [path, options] = write.mock.calls[0]
  const create = JSON.parse(options.body)
  expect(path).toBe('/xrpc/com.atproto.repo.createRecord')
  expect(create).toEqual({
    collection: collections[kind].$type,
    repo: testAccount.did,
    rkey: expect.any(String),
    record: { ...preview, savedAt: expect.any(String) },
  })
  const key = collections[kind].$type + '/' + create.rkey
  read.mockResolvedValueOnce({
    saves: [
      {
        key,
        value: create.record,
        source: { uri: 'at://' + testAccount.did + '/' + key, cid: 'created' },
      },
    ],
    warnings: [],
  })
  fireEvent.click(askToRemove())
  await screen.findByText(new RegExp(label + ' removed'))
  expect(write).toHaveBeenCalledTimes(2)
  expect(write.mock.calls[1][0]).toBe('/xrpc/com.atproto.repo.deleteRecord')
  expect(JSON.parse(write.mock.calls[1][1].body)).toEqual({
    collection: collections[kind].$type,
    repo: testAccount.did,
    rkey: create.rkey,
    swapRecord: 'created',
  })
  expect(read.mock.calls.slice(1).every((call) => call[2] === kind)).toBe(true)
  expect(screen.queryByText('✓ In library')).toBeNull()
  screen.getByText('Add to library')
  screen.getByRole('heading', { name: 'Tracks 1' })
}

test('track permissions cannot add or remove releases but membership is visible', async () => {
  const write = await findRelease(createScope + ' repo:' + original.$type + '?action=delete', true)
  await screen.findByText('✓ In library')
  expect(screen.queryByText('Add to library')).toBeNull()
  expect(document.querySelector('section.release button')).toBeNull()
  expect(document.querySelector('section.track button')).toBeTruthy()
  expect(write).not.toHaveBeenCalled()
})

test('a release saved elsewhere during search prevents a duplicate', async () => {
  const write = await findRelease()
  read.mockResolvedValueOnce({ saves: [savedRelease], warnings: [] })
  fireEvent.click(screen.getByText('Add to library'))
  await screen.findByText(/Already saved/)
  expect(write).not.toHaveBeenCalled()
  screen.getByText(savedRelease.source.uri)
})

test('a track creation grant alone cannot add an absent release', async () => {
  const write = await findRelease(createScope)
  expect(screen.queryByText('Add to library')).toBeNull()
  expect(write).not.toHaveBeenCalled()
})

test('an incomplete release recheck blocks creation and leaves the track visible', async () => {
  const write = await findRelease()
  read.mockResolvedValueOnce({ saves: [], warnings: ['Unreadable release'] })
  fireEvent.click(screen.getByText('Add to library'))
  await screen.findByText(/Couldn’t check your releases/)
  expect(write).not.toHaveBeenCalled()
  screen.getByRole('heading', { name: 'Tracks 1' })
})

async function findArtist(scope = requestedScope) {
  const artist = {
    ...group['artist-credit'][0].artist,
    name: 'Radiohead',
    type: 'Group',
    area: { name: 'United Kingdom' },
    disambiguation: 'Oxford band',
  }
  const request = vi.fn(async (_url: string) =>
    Response.json({ artists: [artist, { ...artist, name: '  ' }, { ...artist, id: 'bad' }] }),
  )
  vi.stubGlobal('fetch', request)
  const creditedTrack = stored(
    {
      ...original,
      artistCredits: group['artist-credit'].map(({ name, artist }) => ({
        name,
        catalogueIds: ['musicbrainz.org:' + artist.id],
      })),
    },
    'track',
  )
  const write = await viewSavedTracks([creditedTrack, savedRelease], scope)
  read.mockResolvedValue(empty)
  fireEvent.click(screen.getByText('Find a track, release or artist'))
  fireEvent.change(screen.getByLabelText('Find'), { target: { value: 'artist' } })
  expect(screen.queryByLabelText('Title')).toBeNull()
  fireEvent.change(screen.getByLabelText('Artist name'), { target: { value: 'Radiohead' } })
  fireEvent.click(screen.getByText('Search MusicBrainz'))
  fireEvent.click(await screen.findByText('Preview save'))
  expect(request.mock.calls[0][0]).toBe('/api/artists?title=&artist=Radiohead')
  expect(read.mock.calls.at(-1)?.[2]).toBe('artist')
  expect(write).not.toHaveBeenCalled()
  return write
}

test('an explicit artist save is independent of both track and release credits', async () => {
  const write = await findArtist()
  screen.getByText(/Skipped 2 invalid/)
  screen.getByText('Group · United Kingdom · Oxford band')
  const preview = JSON.parse(document.querySelector('article pre')!.textContent!)
  expect(preview).toEqual(
    examples.saves.find((save) => save.value.$type === collections.artist.$type)!.value,
  )
  await checkAddAndRemove('artist', write, preview)
  expect(document.querySelector('section.artist')).toBeNull()
  for (const kind of ['track', 'release'])
    expect(document.querySelector('section.' + kind + ' pre')!.textContent).toContain(
      group['artist-credit'][0].artist.id,
    )
})

test('earlier grants allow artist membership checks without artist writes', async () => {
  const write = await findArtist(createScope)
  expect(screen.queryByText('Add to library')).toBeNull()
  read.mockResolvedValue(examples)
  fireEvent.click(screen.getByText('View my library'))
  await screen.findByText('✓ In library')
  screen.getByRole('heading', { name: 'Artists 1' })
  expect(document.querySelector('section.artist button')).toBeNull()
  expect(write).not.toHaveBeenCalled()
})
