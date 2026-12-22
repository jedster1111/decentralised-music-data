// @vitest-environment jsdom
import { createElement } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { atprotoLoopbackClientMetadata } from '@atproto/oauth-client-browser'
import { afterEach, expect, test, vi } from 'vitest'
import { ArtistRelease } from '../src/catalogue/ArtistRelease'
import { publisher, readSingle } from '../src/catalogue/artist'
import { artistScope, publishSingle } from '../src/catalogue/publish'
import { publisherOrigin } from '../src/catalogue/Publisher'
import { useLibrary } from '../src/library/useLibrary'
import { clientIdFor, loopbackClientId, requestedScope } from '../src/session/oauth'
import { did, recordingUri, sameTitle, track, windowlicker } from '../interop/fixtures'
import player from '../north-pier/public/apple.html?raw'

const { document, DOMParser } = globalThis

afterEach(() => {
  cleanup()
  document.body.replaceChildren()
  vi.unstubAllGlobals()
  vi.resetModules()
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

  function write(repo, collection, rkey, value) {
    const uri = 'at://' + repo + '/' + collection + '/' + rkey
    records.set(uri, { uri, cid: 'test', value })
  }
  const publish = vi.fn(async (_, options) => {
    const { repo, writes } = JSON.parse(options.body)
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

function Manager({ account }) {
  return createElement(ArtistRelease, { library: useLibrary(account) })
}

test('a slow earlier read cannot restore a withdrawn source on the same track', async () => {
  const { artist, records } = testRepositories()
  await publishSingle(artist)
  records.set(windowlicker.uri, windowlicker)
  document.body.innerHTML = new DOMParser().parseFromString(player, 'text/html').body.innerHTML
  await import('../north-pier/public/apple.js')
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
  const pending = entry.onclick()
  await waitFor(() => expect(first).toBe(false))
  records.get(recordingUri).value.sources = []
  await entry.onclick()
  delayed.resolve(old)
  await pending
  screen.getByText(/no current sources/)
  expect(document.querySelector('iframe')).toBeNull()
})

test('only the test publisher gets the two catalogue create scopes', async () => {
  const artist = atprotoLoopbackClientMetadata(loopbackClientId(publisherOrigin, artistScope))
  expect(artist.redirect_uris).toEqual([publisherOrigin + '/'])
  expect(artist.scope).toBe(
    'atproto repo:uk.co.jedthompson.music.catalogue.recording?action=create repo:uk.co.jedthompson.music.catalogue.release?action=create',
  )
  const manager = atprotoLoopbackClientMetadata(clientIdFor('http://127.0.0.1:5178'))
  expect(manager.scope).toBe(requestedScope)
  expect(manager.scope).not.toContain('catalogue.recording')
  const { listener } = testRepositories()
  await expect(publishSingle({ ...listener, scope: artistScope })).rejects.toThrow('publisher')
  await expect(publishSingle({ ...listener, did: publisher.did })).rejects.toThrow('permissions')
  expect(listener.fetch).not.toHaveBeenCalled()
})

test('a failed batch or a different public recording never verifies', async () => {
  const { artist, records } = testRepositories()
  artist.fetch.mockResolvedValueOnce(new Response(null, { status: 403 }))
  await expect(publishSingle(artist)).rejects.toThrow('403')
  await publishSingle(artist)
  records.get(recordingUri).uri += 'a'
  await expect(readSingle(new AbortController().signal)).rejects.toThrow('Unexpected')
  artist.fetch.mockRejectedValueOnce(new Error('offline'))
  await expect(publishSingle(artist)).rejects.toThrow('verify')
})

test('the manager saves the published recording once and a fresh player follows only its current sources', async () => {
  const { artist, listener, records, reads } = testRepositories()
  await publishSingle(artist)
  const [method, request] = artist.fetch.mock.calls[0]
  expect(method).toBe('/xrpc/com.atproto.repo.applyWrites')
  const { repo, writes } = JSON.parse(request.body)
  expect(repo).toBe(publisher.did)
  expect(writes.map((write) => write.$type)).toEqual(
    Array(2).fill('com.atproto.repo.applyWrites#create'),
  )
  const song = records.get(recordingUri)
  song.value.artistCredits[0].privateNote = 'not a library field'
  render(createElement(Manager, { account: listener }))
  fireEvent.click(await screen.findByText('Add to library'))
  await screen.findByText('Public save verified.')
  expect(listener.fetch.mock.calls[0][0]).toBe('/xrpc/com.atproto.repo.createRecord')
  const saved = [...records.values()].find(
    ({ uri }) => uri.startsWith('at://' + did + '/' + track + '/') && uri !== sameTitle.uri,
  )
  expect(saved.value).toEqual({ ...windowlicker.value, savedAt: expect.any(String) })
  expect(saved.uri).not.toBe(sameTitle.uri)
  cleanup()
  render(createElement(Manager, { account: listener }))
  await screen.findByText(/In library/)
  expect(screen.queryByText('Add to library')).toBeNull()
  expect(listener.fetch).toHaveBeenCalledTimes(1)
  cleanup()

  reads.length = 0
  document.body.innerHTML = new DOMParser().parseFromString(player, 'text/html').body.innerHTML
  await import('../north-pier/public/apple.js')
  const entry = await screen.findByRole('button', { name: /Artist catalogue/ })
  expect(reads).toEqual(['at://' + did + '/' + track + '/'])
  fireEvent.click(entry)
  const open = await screen.findByText('Open in Apple Music')
  expect(open.href).toBe(song.value.sources[0].url)
  expect(document.querySelector('iframe').src).toBe(
    'https://embed.music.apple.com/gb/song/281953327',
  )
  expect(JSON.parse(document.getElementById('save').textContent)).toEqual(saved)
  expect(JSON.parse(document.getElementById('recording').textContent)).toEqual(song)
  expect(reads.at(-1)).toBe(recordingUri)
  const old = Array.from(document.querySelectorAll('#saves button')).find(
    (button) => button.value === sameTitle.uri,
  )
  fireEvent.click(old)
  await screen.findByText(/no recording link/)
  expect(document.querySelector('iframe')).toBeNull()
  expect(reads).toHaveLength(2)
  song.value.sources = []
  fireEvent.click(entry)
  await screen.findByText(/no current sources/)
  records.delete(recordingUri)
  fireEvent.click(entry)
  await screen.findByText(/Your save is intact/)
  expect(document.querySelector('iframe')).toBeNull()
  expect(JSON.parse(document.getElementById('save').textContent)).toEqual(saved)
  records.set(recordingUri, {
    ...song,
    value: { ...song.value, sources: [{ url: 'https://music.apple.com/gb/song/123' }] },
  })
  fireEvent.click(entry)
  await waitFor(() =>
    expect(document.querySelector('iframe')?.src).toBe('https://embed.music.apple.com/gb/song/123'),
  )
})
