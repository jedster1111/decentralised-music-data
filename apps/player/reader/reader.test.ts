import { afterEach, expect, test, vi } from 'vitest'
import { loadExamples } from '../library/examples'
import { resolveIdentity } from '../../../shared/identity'
import { loadRepository } from './repository'

const did = 'did:plc:abcdefghijklmnopqrstuvwx'
const pds = 'https://pds.test'
const doc = {
  id: did,
  alsoKnownAs: ['at://listener.test'],
  service: [{ id: '#atproto_pds', type: 'AtprotoPersonalDataServer', serviceEndpoint: pds }],
}
const { signal } = new AbortController()

function respond(...pages: unknown[]) {
  const urls: URL[] = []
  vi.stubGlobal('fetch', (url: URL) => {
    urls.push(new URL(url))
    const page = pages.shift()
    if (!page) throw new Error('Unexpected request')
    return page instanceof Response ? page : Response.json(page)
  })
  return urls
}

afterEach(() => {
  vi.unstubAllGlobals()
})

test('a handle must resolve in both directions', async () => {
  const urls = respond({ did }, doc, { did }, doc)
  expect(await resolveIdentity(' @Listener.test ', signal)).toEqual({
    did,
    pds,
    handle: 'listener.test',
  })
  expect(urls[0].searchParams.get('handle')).toBe('listener.test')
  expect(urls[1].href).toBe('https://plc.directory/' + did)
  await expect(resolveIdentity('another.test', signal)).rejects.toThrow('does not confirm')
})

test('web DID skips handle lookup and accepts a qualified service id', async () => {
  const id = 'did:web:listener.test'
  const urls = respond({ id, service: [{ ...doc.service[0], id: id + '#atproto_pds' }] })
  expect(await resolveIdentity(id, signal)).toEqual({ did: id, pds })
  expect(urls[0].href).toBe('https://listener.test/.well-known/did.json')
})

test('rejects a different DID or a non-HTTPS PDS', async () => {
  respond(
    { ...doc, id: 'did:web:other.test' },
    { ...doc, service: [{ ...doc.service[0], serviceEndpoint: 'http://pds.test' }] },
  )
  await expect(resolveIdentity(did, signal)).rejects.toThrow('different account')
  await expect(resolveIdentity(did, signal)).rejects.toThrow('Invalid PDS')
})

const examples = loadExamples()
const records = examples.map(({ key, value }) => ({
  uri: 'at://' + did + '/' + key,
  cid: 'test',
  value,
}))

test('reconstructs all four saves across pages, preserving addresses and CIDs', async () => {
  const artist = records.filter((r) => r.value.$type.endsWith('.artist'))
  const album = records.filter((r) => r.value.$type.endsWith('.release'))
  const tracks = records.filter((r) => r.value.$type.endsWith('.track'))
  const urls = respond(
    { records: artist },
    { records: album },
    { records: [tracks[0]], cursor: 'next+page' },
    { records: [tracks[1]] },
  )
  const { saves, warnings } = await loadRepository({ did, pds }, signal)
  expect(warnings).toEqual([])
  expect(saves).toHaveLength(4)
  for (const { uri, cid, value } of records) {
    expect(saves).toContainEqual({
      key: uri.slice(('at://' + did + '/').length),
      value,
      source: { uri, cid },
    })
  }
  expect(urls[3].searchParams.get('cursor')).toBe('next+page')
  expect(urls.map((url) => url.searchParams.get('collection'))).toEqual([
    'uk.co.jedthompson.music.library.artist',
    'uk.co.jedthompson.music.library.release',
    'uk.co.jedthompson.music.library.track',
    'uk.co.jedthompson.music.library.track',
  ])
  expect(urls.every((url) => url.origin === pds && url.searchParams.get('repo') === did)).toBe(true)
})

test('skips foreign and malformed records, keeping the valid ones', async () => {
  const artist = records.find((r) => r.value.$type.endsWith('.artist'))!
  respond(
    {
      records: [
        { ...artist, uri: artist.uri.replace(did, 'did:web:other.test') },
        { ...artist, value: {} },
        artist,
      ],
    },
    { records: [] },
    { records: [] },
  )
  const result = await loadRepository({ did, pds }, signal)
  expect(result.saves).toHaveLength(1)
  expect(result.warnings).toHaveLength(2)
})

test('an empty library is distinct from a failed page or repeated cursor', async () => {
  const empty = { records: [] }
  const page = { ...empty, cursor: 'same' }
  respond(empty, empty, empty, page, new Response(null, { status: 503 }), page, page)
  const load = () => loadRepository({ did, pds }, signal)
  expect(await load()).toEqual({ saves: [], warnings: [] })
  await expect(load()).rejects.toThrow('503')
  await expect(load()).rejects.toThrow('cursor')
})

test('a repeated address on a later page keeps the first valid save', async () => {
  const artist = records.find((record) => record.value.$type.endsWith('.artist'))!
  respond({ records: [artist], cursor: 'more' }, { records: [{ ...artist, cid: 'later' }] })
  const { saves, warnings } = await loadRepository({ did, pds }, signal, 'artist')
  expect(saves.map((save) => save.source?.cid)).toEqual([artist.cid])
  expect(warnings).toEqual(['Repeated address ' + artist.uri])
})

test('browsing retains valid saves across failed pages and reports incomplete collections', async () => {
  const empty = { records: [] }
  respond(
    new Response(null, { status: 503 }),
    empty,
    { records: [records[2]], cursor: 'next' },
    new Response(null, { status: 503 }),
  )
  const result = await loadRepository({ did, pds }, signal, undefined, 'browse')
  expect(result.warnings).toHaveLength(2)
  expect(result.saves.map((save) => save.source?.uri)).toEqual([records[2].uri])
  respond({ records: [records[2]], cursor: 'next' }, new Response(null, { status: 503 }))
  await expect(loadRepository({ did, pds }, signal, 'track')).rejects.toThrow('503')
})
