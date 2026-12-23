// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { atprotoLoopbackClientMetadata } from '@atproto/oauth-client-browser'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ArtistRelease } from '../apps/player/catalogue/ArtistRelease'
import { catalogueAddress } from '../apps/player/catalogue/catalogueApi'
import { trackFromSingle } from '../apps/player/catalogue/trackFromSingle'
import { publisher, readSingle, loadCatalogue } from '../shared/catalogue'
import {
  publishProfile,
  publishSingle,
  prepareSingle,
  updateRecording,
} from '../apps/artist/publish'
import { App as Artist } from '../apps/artist/App'
import { artistScope, clientIdFor as artistClientId } from '../apps/artist/oauth'
import { useLibrary } from '../apps/player/library/useLibrary'
import { clientIdFor, requestedScope } from '../apps/player/session/oauth'
import { did, recordingUri, sameTitle, track, windowlicker } from './fixtures'
import { App as Player } from '../apps/player/App'
import { useSession } from '../shared/useSession'
import { discover } from '../apps/player/playback/discovery'

import song from '../examples/catalogue/recording/3n5byzkyd4k2i.json'
import single from '../examples/catalogue/release/3n5byzkyd4l2i.json'
import pierSong from '../examples/catalogue/recording/3n5c54naqvk2l.json'
import pierSingle from '../examples/catalogue/release/3n5c54naqvl2l.json'

const testSingle = { key: '3n5byzkyd4l2i', song, single }
const northPierKey = '3n5c54naqvl2l'
const testPier = { key: northPierKey, song: pierSong, single: pierSingle }

const { document } = globalThis
vi.mock('../shared/useSession', () => ({ useSession: vi.fn(() => ({})) }))
vi.mock('../apps/player/playback/discovery', () => ({ discover: vi.fn(async () => []) }))

function publicPlayer() {
  render(createElement(Player))
  fireEvent.click(screen.getByText(/Open public library/))
}
function details(label) {
  return JSON.parse(screen.getByText(label).closest('details').querySelector('pre').textContent)
}

beforeEach(() => {
  vi.stubEnv('VITE_CATALOGUE_URL', undefined)
})

afterEach(() => {
  cleanup()
  document.body.replaceChildren()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  globalThis.history.replaceState(null, '', '/')
  vi.clearAllMocks()
  useSession.mockReturnValue({})
})

function testRepositories() {
  const records = new Map([[sameTitle.uri, sameTitle]])
  const reads = []
  function lookup(input) {
    const url = new URL(input)
    if (url.origin === 'https://plc.directory')
      return Response.json({
        id: url.pathname.slice(1),
        service: [
          {
            id: '#atproto_pds',
            type: 'AtprotoPersonalDataServer',
            serviceEndpoint: 'https://pds.test',
          },
        ],
      })
    const { repo, collection, rkey } = Object.fromEntries(url.searchParams)
    const prefix = 'at://' + repo + '/' + collection + '/'
    reads.push(prefix + (rkey ?? ''))
    if (url.pathname.endsWith('.listRecords'))
      return Response.json({
        records: [...records.values()].filter((record) => record.uri.startsWith(prefix)),
      })
    const result = records.get(prefix + rkey)
    return result ? Response.json(result) : new Response(null, { status: 404 })
  }

  let revision = 0
  function write(repo, collection, rkey, value) {
    const uri = 'at://' + repo + '/' + collection + '/' + rkey
    records.set(uri, { uri, cid: 'test' + ++revision, value })
  }
  const publish = vi.fn(async (method, options) => {
    const { repo, writes, collection, rkey, record, swapRecord } = JSON.parse(options.body)
    if (method === '/xrpc/com.atproto.repo.putRecord') {
      const current = records.get('at://' + repo + '/' + collection + '/' + rkey)
      if ((current?.cid ?? null) !== swapRecord) return new Response(null, { status: 400 })
      write(repo, collection, rkey, record)
      return Response.json({})
    }
    if (
      writes.some((item) => records.has('at://' + repo + '/' + item.collection + '/' + item.rkey))
    )
      return new Response(null, { status: 400 })
    for (const item of writes) write(repo, item.collection, item.rkey, item.value)
    return Response.json({})
  })
  const save = vi.fn(async (_, options) => {
    const { repo, record, rkey, collection } = JSON.parse(options.body)
    write(repo, collection, rkey, record)
    return Response.json({})
  })
  vi.stubGlobal('fetch', async (input) => lookup(input))
  return {
    artist: { did: publisher.did, scope: artistScope, fetch: publish },
    listener: { did, scope: requestedScope, fetch: save },
    records,
    reads,
  }
}

function Catalogue({ account }) {
  return createElement(ArtistRelease, { library: useLibrary(account) })
}

const profileUri = 'at://' + publisher.did + '/uk.co.jedthompson.music.catalogue.profile/self'
const readPier = () => readSingle(new AbortController().signal, northPierKey)

test('the catalogue follows a rename while Player keeps the saved credit without the profile', async () => {
  const { artist, listener, records, reads } = testRepositories()
  const band = await publishProfile(artist, 'The Tide Tables')
  const pier = await publishSingle(artist, testPier)
  expect(pier.song).not.toHaveProperty('artistCredits')
  expect(pier.single).not.toHaveProperty('artistCredits')
  expect(pier.recordingCredits).toEqual([{ name: 'The Tide Tables' }])
  expect(pier.releaseCredits).toEqual(pier.recordingCredits)
  reads.length = 0
  render(createElement(Catalogue, { account: listener }))
  fireEvent.click(await screen.findByText('Add to library'))
  await screen.findByText('Public save verified.')
  expect(reads.filter((uri) => uri === profileUri)).toHaveLength(1)
  const saved = [...records.values()].find(
    ({ value }) => value.$type === track && value.title === 'North Pier',
  )
  expect(saved.value.artistCredits).toEqual(pier.recordingCredits)
  expect(saved.value.catalogueIds).toEqual([pier.uri])
  cleanup()

  await publishProfile(artist, 'The Tides', band)
  const renamed = await readPier()
  expect(renamed.recordingCredits).toEqual([{ name: 'The Tides' }])
  expect(renamed.releaseCredits).toEqual(renamed.recordingCredits)
  expect(renamed.song).toEqual(pier.song)
  expect(renamed.single).toEqual(pier.single)
  render(createElement(Catalogue, { account: listener }))
  await screen.findByText(/In library/)
  screen.getByText('The Tides')
  expect(listener.fetch).toHaveBeenCalledTimes(1)
  cleanup()

  records.delete(profileUri)
  reads.length = 0
  publicPlayer()
  fireEvent.click(await screen.findByRole('button', { name: /North Pier.*The Tide Tables/ }))
  await screen.findByText(/no current sources/)
  expect(reads).not.toContain(profileUri)
  expect(details('Listener save').value.artistCredits).toEqual([{ name: 'The Tide Tables' }])
})

test('each explicit credit overrides only its own profile default', async () => {
  const { artist, records, reads } = testRepositories()
  await publishProfile(artist, 'The Tide Tables')
  reads.length = 0
  const explicit = await publishSingle(artist, testSingle)
  expect(reads).not.toContain(profileUri)
  expect(trackFromSingle(explicit).value.artistCredits).toEqual([{ name: 'Aphex Twin' }])

  const pier = await publishSingle(artist, testPier)
  const song = records.get(pier.uri).value
  const single = [...records.values()].find(({ uri }) => uri.endsWith('/' + northPierKey)).value
  const guests = [{ name: 'The Tide Tables', joinPhrase: ' feat. ' }, { name: 'Kai' }]
  song.artistCredits = guests
  const collaboration = await readPier()
  expect(trackFromSingle(collaboration).value.artistCredits).toEqual(guests)
  expect(collaboration.releaseCredits).toEqual([{ name: 'The Tide Tables' }])
  delete song.artistCredits
  single.artistCredits = [{ name: 'Various Artists' }]
  const compilation = await readPier()
  expect(compilation.releaseCredits).toEqual(single.artistCredits)
  expect(trackFromSingle(compilation).value.artistCredits).toEqual([{ name: 'The Tide Tables' }])
  song.artistCredits = [{ name: ' ' }]
  await expect(readPier()).rejects.toThrow('Missing credited name')
})

test('invalid or missing profiles never attribute a track to its release artist or block explicit credits', async () => {
  const { artist, records } = testRepositories()
  await publishProfile(artist, 'The Tide Tables')
  const pier = await publishSingle(artist, testPier)
  const band = records.get(profileUri)
  for (const invalid of [
    { ...band, uri: profileUri.replace(publisher.did, did) },
    { ...band, value: { ...band.value, name: '  ' } },
    { ...band, value: { ...band.value, $type: track } },
    undefined,
  ]) {
    records.set(profileUri, invalid)
    const result = await readPier()
    expect(result.recordingCredits).toBeUndefined()
    expect(() => trackFromSingle(result)).toThrow('profile')
  }
  records.get(pier.uri).value.artistCredits = [{ name: 'Guest' }]
  const guest = await readPier()
  expect(guest.releaseCredits).toBeUndefined()
  expect(trackFromSingle(guest).value.artistCredits).toEqual([{ name: 'Guest' }])
})

test('a profile write uses the current version and will not replace a concurrent edit', async () => {
  const { artist, records } = testRepositories()
  await expect(publishProfile(artist, '  ')).rejects.toThrow('name')
  expect(artist.fetch).not.toHaveBeenCalled()
  const band = await publishProfile(artist, 'The Tide Tables')
  const other = { ...band.value, name: 'New name' }
  records.set(profileUri, { uri: profileUri, cid: 'new', value: other })
  await expect(publishProfile(artist, 'Overwrite', band)).rejects.toThrow('differs')
  expect(records.get(profileUri).value).toEqual(other)
})

test('a slow earlier read cannot restore a withdrawn source on the same track', async () => {
  const { artist, records } = testRepositories()
  await publishSingle(artist, testSingle)
  records.set(windowlicker.uri, windowlicker)
  publicPlayer()
  const entry = await screen.findByRole('button', { name: /Artist catalogue/ })
  const read = globalThis.fetch
  const delayed = Promise.withResolvers()
  const old = Response.json(records.get(recordingUri))
  let first = true
  vi.stubGlobal('fetch', async (input) => {
    if (first && String(input).includes('getRecord')) {
      first = false
      return delayed.promise
    }
    return read(input)
  })
  fireEvent.click(entry)
  await waitFor(() => expect(first).toBe(false))
  records.get(recordingUri).value.sources = []
  fireEvent.click(entry)
  await screen.findByText(/no current sources/)
  await act(async () => delayed.resolve(old))
  screen.getByText(/no current sources/)
  expect(document.querySelector('iframe')).toBeNull()
})

test('only the test publisher gets catalogue creation and profile editing permissions', async () => {
  const artist = atprotoLoopbackClientMetadata(artistClientId('http://127.0.0.1:5180'))
  expect(artist.redirect_uris).toEqual(['http://127.0.0.1:5180/'])
  expect(artist.scope).toBe(
    'atproto repo:uk.co.jedthompson.music.catalogue.recording?action=create repo:uk.co.jedthompson.music.catalogue.release?action=create repo:uk.co.jedthompson.music.catalogue.profile?action=create repo:uk.co.jedthompson.music.catalogue.profile?action=update repo:uk.co.jedthompson.music.catalogue.recording?action=update',
  )
  const manager = atprotoLoopbackClientMetadata(clientIdFor('http://127.0.0.1:5174'))
  expect(manager.scope).toBe(requestedScope)
  expect(manager.scope).not.toContain('music.catalogue.')
  const { listener } = testRepositories()
  await expect(publishSingle({ ...listener, scope: artistScope }, testSingle)).rejects.toThrow(
    'publisher',
  )
  await expect(publishSingle({ ...listener, did: publisher.did }, testSingle)).rejects.toThrow(
    'permissions',
  )
  await expect(publishProfile({ ...listener, scope: artistScope }, 'A')).rejects.toThrow(
    'permission',
  )
  await expect(publishProfile({ ...listener, did: publisher.did }, 'A')).rejects.toThrow(
    'permission',
  )
  expect(listener.fetch).not.toHaveBeenCalled()
})

test('a failed batch or a different public recording never verifies', async () => {
  const { artist, records } = testRepositories()
  artist.fetch.mockResolvedValueOnce(new Response(null, { status: 403 }))
  await expect(publishSingle(artist, testSingle)).rejects.toThrow('403')
  await publishSingle(artist, testSingle)
  records.get(recordingUri).uri += 'a'
  await expect(readSingle(new AbortController().signal, testSingle.key)).rejects.toThrow(
    'Unexpected',
  )
  artist.fetch.mockRejectedValueOnce(new Error('offline'))
  await expect(publishSingle(artist, testSingle)).rejects.toThrow('verify')
})

test('Player saves the published recording once and a fresh player follows only its current sources', async () => {
  const { artist, listener, records, reads } = testRepositories()
  await publishSingle(artist, testSingle)
  const [method, request] = artist.fetch.mock.calls[0]
  expect(method).toBe('/xrpc/com.atproto.repo.applyWrites')
  const { repo, writes } = JSON.parse(request.body)
  expect(repo).toBe(publisher.did)
  expect(writes.map((write) => write.$type)).toEqual(
    Array(2).fill('com.atproto.repo.applyWrites#create'),
  )
  const song = records.get(recordingUri)
  song.value.artistCredits[0].privateNote = 'not a library field'
  render(createElement(Catalogue, { account: listener }))
  fireEvent.click(await screen.findByText('Add to library'))
  await screen.findByText('Public save verified.')
  expect(listener.fetch.mock.calls[0][0]).toBe('/xrpc/com.atproto.repo.createRecord')
  const saved = [...records.values()].find(
    ({ uri }) => uri.startsWith('at://' + did + '/' + track + '/') && uri !== sameTitle.uri,
  )
  expect(saved.value).toEqual({ ...windowlicker.value, savedAt: expect.any(String) })
  expect(saved.uri).not.toBe(sameTitle.uri)
  cleanup()
  render(createElement(Catalogue, { account: listener }))
  await screen.findByText(/In library/)
  expect(screen.queryByText('Add to library')).toBeNull()
  expect(listener.fetch).toHaveBeenCalledTimes(1)
  cleanup()

  reads.length = 0
  publicPlayer()
  const entry = await screen.findByRole('button', { name: /Artist catalogue/ })
  expect(reads).toHaveLength(3)
  expect(reads.at(-1)).toBe('at://' + did + '/' + track + '/')
  fireEvent.click(entry)
  const open = await screen.findByText('Open in Apple Music')
  expect(open.href).toBe(song.value.sources[0].url)
  expect(document.querySelector('iframe').src).toBe(
    'https://embed.music.apple.com/gb/song/281953327',
  )
  expect(details('Listener save')).toEqual(saved)
  expect(details('Publisher recording')).toEqual(song)
  expect(reads.at(-1)).toBe(recordingUri)
  const old = screen.getByRole('button', { name: /^Listen to Windowlicker(?!.*Artist catalogue)/ })
  fireEvent.click(old)
  await screen.findByText(/No YouTube streaming links/)
  expect(discover).toHaveBeenCalledExactlyOnceWith(sameTitle.value.catalogueIds[0].split(':')[1])
  expect(document.querySelector('iframe')).toBeNull()
  expect(reads).toHaveLength(4)
  song.value.sources = []
  fireEvent.click(entry)
  await screen.findByText(/no current sources/)
  records.delete(recordingUri)
  fireEvent.click(entry)
  await screen.findByText(/Your save is intact/)
  expect(document.querySelector('iframe')).toBeNull()
  expect(details('Listener save')).toEqual(saved)
  records.set(recordingUri, {
    ...song,
    value: { ...song.value, sources: [{ url: 'https://music.apple.com/gb/song/123' }] },
  })
  fireEvent.click(entry)
  await waitFor(() =>
    expect(document.querySelector('iframe')?.src).toBe('https://embed.music.apple.com/gb/song/123'),
  )
})

const fields = {
  title: '  New single ',
  links: 'https://music.apple.com/gb/song/123\nhttps://youtu.be/abcdefghijk',
}
test('an arbitrary single keeps its keys on retry, appears on refresh and saves with the profile credit', async () => {
  const { artist, listener } = testRepositories()
  await publishProfile(artist, 'The Tide Tables')
  render(createElement(Catalogue, { account: listener }))
  await screen.findByText('No readable singles.')
  const draft = prepareSingle(fields, 'First release')
  artist.fetch.mockRejectedValueOnce(new Error('offline'))
  await expect(publishSingle(artist, draft)).rejects.toThrow('Retry')
  const entry = await publishSingle(artist, draft)
  expect(artist.fetch.mock.calls[1][1].body).toEqual(artist.fetch.mock.calls[2][1].body)
  expect(entry.song.title).toBe('New single')
  expect(entry.single.title).toBe('First release')
  expect(entry.song).not.toHaveProperty('artistCredits')
  expect(entry.single.tracks).toEqual([entry.uri])
  expect(entry.song.sources.map((s) => s.url)).toEqual(fields.links.split('\n'))
  fireEvent.click(screen.getByText('Refresh catalogue'))
  fireEvent.click(await screen.findByText('Add to library'))
  await screen.findByText('Public save verified.')
  expect(JSON.parse(listener.fetch.mock.calls[0][1].body).record).toMatchObject({
    title: 'New single',
    artistCredits: [{ name: 'The Tide Tables' }],
    release: { title: 'First release' },
    catalogueIds: [entry.uri],
  })
})

test('a recording edit preserves overrides and unknown fields, protects its version and reads back a lost response', async () => {
  const { artist, records } = testRepositories()
  await publishSingle(artist, testSingle)
  const raw = records.get(recordingUri)
  raw.value.future = 'untouched'
  const { recordings } = await loadCatalogue(new AbortController().signal)
  const [before] = recordings
  const write = artist.fetch.getMockImplementation()
  artist.fetch.mockImplementationOnce(async (...args) => {
    await write(...args)
    throw new Error('timeout')
  })
  const after = await updateRecording(artist, before, { title: 'Corrected', links: '' })
  expect(after.uri).toBe(before.uri)
  expect(after.song).toEqual({ ...song, title: 'Corrected', future: 'untouched', sources: [] })
  expect(JSON.parse(artist.fetch.mock.calls[1][1].body).swapRecord).toBe(before.cid)
  expect((await loadCatalogue(new AbortController().signal)).singles[0].single).toEqual(single)
  records.get(recordingUri).cid = 'concurrent'
  await expect(updateRecording(artist, before, fields)).rejects.toThrow('differs')
  expect(records.get(recordingUri).value).toEqual(after.song)
})

test('invalid inputs and missing artist permissions cannot change a recording', async () => {
  const { artist, listener } = testRepositories()
  const entry = await publishSingle(artist, testSingle)
  artist.fetch.mockClear()
  for (const input of [
    { ...fields, title: ' ' },
    { ...fields, links: 'https://example.com/' },
    { ...fields, links: 'javascript:alert(1)' },
  ]) {
    expect(() => prepareSingle(input, '')).toThrow()
    await expect(updateRecording(artist, entry, input)).rejects.toThrow()
  }
  await expect(
    updateRecording({ ...artist, scope: listener.scope }, entry, fields),
  ).rejects.toThrow('permission')
  await expect(updateRecording({ ...artist, did: listener.did }, entry, fields)).rejects.toThrow(
    'permission',
  )
  await expect(
    updateRecording(
      artist,
      { ...entry, uri: entry.uri.replace(publisher.did, listener.did) },
      fields,
    ),
  ).rejects.toThrow('address')
  expect(artist.fetch).not.toHaveBeenCalled()
})

function fill(container, label, value) {
  fireEvent.change(container.getByLabelText(label), { target: { value } })
}

test('Artist publishes and edits a single through its forms and Player saves and plays it without reloading the library', async () => {
  const { artist, listener } = testRepositories()
  useSession.mockReturnValue({ account: artist })
  render(createElement(Artist))
  await screen.findByText('No published tracks yet.')
  fill(screen, 'Public artist name', 'First Name')
  fireEvent.click(screen.getByText('Publish profile'))
  fireEvent.click(await screen.findByText('Publish a new single'))
  fill(screen, 'Track title', 'Sea Glass')
  fill(screen, 'Streaming links', fields.links)
  artist.fetch.mockRejectedValueOnce(new Error('timeout'))
  fireEvent.click(screen.getByText('Publish single'))
  fireEvent.click(await screen.findByText('Retry publication'))
  fireEvent.click(await screen.findByText('Sea Glass'))
  expect(artist.fetch.mock.calls[1][1].body).toBe(artist.fetch.mock.calls[2][1].body)
  const edit = within(screen.getByText('Update recording').closest('form'))
  fill(edit, 'Track title', 'Sea Glass (Live)')
  fireEvent.click(edit.getByText('Update recording'))
  await screen.findByText('Sea Glass (Live)')
  fill(screen, 'Public artist name', 'Second Name')
  fireEvent.click(screen.getByText('Update profile'))
  await screen.findByText('Second Name')
  cleanup()
  useSession.mockReturnValue({ account: listener })
  render(createElement(Player))
  fireEvent.click(screen.getByText('Artist catalogue'))
  fireEvent.click(await screen.findByText('Add to library'))
  await screen.findByText('Public save verified.')
  const selected = await screen.findByRole('button', { name: /Listen to Sea Glass .*Second Name/ })
  fireEvent.click(selected)
  expect((await screen.findByTitle('Apple Music player')).src).toBe(
    'https://embed.music.apple.com/gb/song/123',
  )
  fireEvent.click(screen.getByText('YouTube'))
  expect((await screen.findByTitle('YouTube player')).src).toContain('/embed/abcdefghijk')
  expect(screen.queryByTitle('Apple Music player')).toBeNull()
  expect(discover).not.toHaveBeenCalled()
  const record = JSON.parse(listener.fetch.mock.calls[0][1].body).record
  expect(record).not.toHaveProperty('sources')
  expect(record.release.title).toBe('Sea Glass')
  expect(record.title).toBe('Sea Glass (Live)')
})

test('signed-out listeners can browse singles but cannot add or remove anything', async () => {
  const { artist, listener } = testRepositories()
  await publishSingle(artist, testSingle)
  publicPlayer()
  fireEvent.click(screen.getByText('Artist catalogue'))
  await screen.findByText(/Explicit recording credit/)
  await screen.findByText('Tracks')
  expect(screen.queryByText('Add to library')).toBeNull()
  expect(screen.queryByText('Remove from library')).toBeNull()
  expect(listener.fetch).not.toHaveBeenCalled()
})

test('publisher markup is text and unsupported links stay inert in both apps', async () => {
  const { records } = testRepositories()
  const title = '<img src="https://another.example/image">'
  const url = 'https://music.apple.com.example/gb/song/123'
  records.set(recordingUri, {
    uri: recordingUri,
    cid: 'test',
    value: { ...song, title, sources: [{ url }] },
  })
  render(createElement(Artist))
  await screen.findByText(title)
  screen.getByText(url)
  expect(document.querySelector('img, iframe, a')).toBeNull()
  cleanup()

  records.set(windowlicker.uri, windowlicker)
  publicPlayer()
  fireEvent.click(await screen.findByRole('button', { name: /Artist catalogue/ }))
  await screen.findByText('No supported streaming links.')
  expect(document.querySelector('img, iframe, a[href="' + url + '"]')).toBeNull()
})

test('malformed releases, other publishers and a missing recording cannot hide a valid single', async () => {
  const { artist, records } = testRepositories()
  await publishSingle(artist, testSingle)
  await publishSingle(artist, testPier)
  records.delete(testPier.single.tracks[0])
  const release = [...records.values()].find((entry) => entry.uri.endsWith(testSingle.key))
  const invalid = {
    ...release,
    uri: release.uri.replace(testSingle.key, '3n5byzkyd4l2j'),
    value: { ...single, tracks: [recordingUri.replace(publisher.did, did)] },
  }
  records.set(invalid.uri, invalid)
  const { singles, skipped } = await loadCatalogue(new AbortController().signal)
  expect(skipped).toBe(2)
  expect(singles.map((entry) => entry.uri)).toEqual([recordingUri])
})

const band = { did: publisher.did, name: 'The Tide Tables' }
const namesake = { ...band, did: 'did:web:another.example' }
const releaseUri = 'at://' + band.did + '/' + single.$type + '/' + testSingle.key
const foreignUri = releaseUri.replace(band.did, namesake.did)
const guestTrack = { position: 1, uri: recordingUri, recording: song }
const edition = {
  uri: releaseUri,
  publisher: band,
  title: single.title,
  artistCredits: [{ name: 'Various Artists' }],
  tracks: [guestTrack],
}

test('only development enables the local catalogue and the query cannot set its address', () => {
  expect(catalogueAddress()).toBeUndefined()
  globalThis.history.replaceState(null, '', '/?catalogue=https://another.example')
  expect(catalogueAddress()).toBe('http://127.0.0.1:8787')
  vi.stubEnv('DEV', false)
  vi.stubEnv('VITE_CATALOGUE_URL', 'https://catalogue.test')
  expect(catalogueAddress()).toBeUndefined()
  vi.stubEnv('MODE', 'cluster')
  expect(catalogueAddress()).toBe('https://catalogue.jedthompson.co.uk')
})

function indexedPlayer(account) {
  vi.stubEnv('VITE_CATALOGUE_URL', 'https://catalogue.test')
  const directRead = globalThis.fetch
  const api = vi.fn()
  vi.stubGlobal('fetch', (url, options) =>
    url.origin === 'https://catalogue.test' ? api(url, options) : directRead(url, options),
  )
  if (account) {
    useSession.mockReturnValue({ account })
    render(createElement(Player))
  } else publicPlayer()
  fireEvent.click(screen.getByText('Artist catalogue'))
  return api
}

async function searchIndex() {
  await screen.findByLabelText('ATProto artist name')
  fill(screen, 'ATProto artist name', 'tide')
  fireEvent.click(screen.getByText('Search Catalogue'))
}

async function openEdition(api, details) {
  api
    .mockResolvedValueOnce(Response.json({ artists: [band] }))
    .mockResolvedValueOnce(
      Response.json({ artist: band, releases: [{ uri: releaseUri, title: single.title }] }),
    )
    .mockResolvedValueOnce(Response.json(details))
  await searchIndex()
  fireEvent.click(await screen.findByText(band.did))
  fireEvent.click(await screen.findByText(releaseUri))
}

test('indexed releases keep positions, save the explicit recording credit once and recheck membership', async () => {
  const { listener } = testRepositories()
  const details = {
    ...edition,
    tracks: [
      guestTrack,
      { position: 2, uri: pierSingle.tracks[0], recording: null },
      { ...guestTrack, position: 3 },
    ],
  }
  await openEdition(indexedPlayer(listener), details)
  await screen.findByText('2. Recording unavailable')
  screen.getByText('3. Windowlicker')
  screen.getByText('Release credit · Various Artists')
  const [first, repeat] = screen.getAllByText('Add to library')
  fireEvent.click(first)
  fireEvent.click(repeat)
  await screen.findAllByText('Public save verified.')
  expect(listener.fetch).toHaveBeenCalledTimes(1)
  expect(JSON.parse(listener.fetch.mock.calls[0][1].body).record).toEqual({
    ...windowlicker.value,
    savedAt: expect.any(String),
  })
  cleanup()
  await openEdition(indexedPlayer(listener), details)
  expect(await screen.findAllByText('✓ In library')).toHaveLength(2)
  expect(screen.queryByText('Add to library')).toBeNull()
})

test('public index search distinguishes a failed request from an empty response and never offers saves', async () => {
  const { listener } = testRepositories()
  const api = indexedPlayer()
  api
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(Response.json({ artists: [] }))
  await searchIndex()
  fireEvent.click(await screen.findByText('Retry'))
  await screen.findByText(/No artists found/)
  await openEdition(api, edition)
  await screen.findByText('1. Windowlicker')
  expect(screen.queryByText('Add to library')).toBeNull()
  expect(listener.fetch).not.toHaveBeenCalled()
  expect(api.mock.calls.slice(-3).map(([url]) => url.pathname + url.search)).toEqual([
    '/artists?q=tide',
    '/artist?did=' + encodeURIComponent(band.did),
    '/release?uri=' + encodeURIComponent(releaseUri),
  ])
  expect(api.mock.calls.every(([, options]) => options.credentials === 'omit')).toBe(true)
})

test('switching same-name publishers discards a late release and blocks a foreign edition of a test recording', async () => {
  const { listener } = testRepositories()
  const api = indexedPlayer(listener)
  const delayed = Promise.withResolvers()
  api
    .mockResolvedValueOnce(Response.json({ artists: [band, namesake] }))
    .mockResolvedValueOnce(Response.json({ artist: band, releases: [edition] }))
    .mockReturnValueOnce(delayed.promise)
    .mockResolvedValueOnce(
      Response.json({ artist: namesake, releases: [{ title: 'Compilation', uri: foreignUri }] }),
    )
    .mockResolvedValueOnce(
      Response.json({ ...edition, title: 'Compilation', uri: foreignUri, publisher: namesake }),
    )
  await searchIndex()
  fireEvent.click(await screen.findByText(band.did))
  fireEvent.click(await screen.findByText(releaseUri))
  fireEvent.click(screen.getByText(namesake.did))
  fireEvent.click(await screen.findByText(foreignUri))
  await screen.findByText('1. Windowlicker')
  await act(async () => delayed.resolve(Response.json(edition)))
  screen.getByRole('heading', { name: 'Compilation' })
  expect(screen.queryByText('Add to library')).toBeNull()
  expect(listener.fetch).not.toHaveBeenCalled()
})

test('no save for a foreign recording or an unresolved recording credit on a test release', async () => {
  const { listener } = testRepositories()
  await openEdition(indexedPlayer(listener), {
    ...edition,
    tracks: [
      { ...guestTrack, uri: recordingUri.replace(band.did, namesake.did) },
      { ...guestTrack, position: 2, recording: { ...song, artistCredits: null } },
    ],
  })
  await screen.findByText('Recording credit unavailable')
  expect(screen.queryByText('Add to library')).toBeNull()
})

test.each([
  { uri: foreignUri },
  { publisher: namesake },
  { tracks: [{ ...guestTrack, position: 0 }] },
  { tracks: [{ ...guestTrack, uri: releaseUri }] },
  { tracks: [{ ...guestTrack, recording: { ...song, artistCredits: [{ name: ' ' }] } }] },
])('invalid release details fail before saving %j', async (invalid) => {
  const { listener } = testRepositories()
  await openEdition(indexedPlayer(listener), { ...edition, ...invalid })
  await screen.findByText('Retry')
  expect(screen.queryByText('Add to library')).toBeNull()
  expect(listener.fetch).not.toHaveBeenCalled()
})
