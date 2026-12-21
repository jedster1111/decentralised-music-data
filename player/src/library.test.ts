import { afterEach, expect, it, vi } from 'vitest'
import artist from '../../examples/library/artist/3jzfcijpj2z2a.json'
import release from '../../examples/library/release/3jzfcijpj2z2b.json'
import northPier from '../../examples/library/track/3jzfcijpj2z2c.json'
import bohemian from '../../examples/library/track/3jzfcijpj2z2d.json'
import { handle, loadLibrary } from './library'
import { credits, recordingId } from './records'

const did = 'did:plc:jjo5byrotxycqwottwh2tlfd'
const endpoint = 'https://test.bsky.network'
const pds = {
  serviceEndpoint: endpoint,
  id: did + '#atproto_pds',
  type: 'AtprotoPersonalDataServer',
}
const doc = { id: did, alsoKnownAs: ['at://' + handle], service: [pds] }
const key = '3jzfcijpj2z2c'
function save(value: { $type: string }, tid = key) {
  return { value, uri: 'at://' + did + '/' + value.$type + '/' + tid, cid: 'cid' }
}

function fixture(
  page: (collection: string, cursor: string | null) => unknown = () => ({ records: [] }),
  identity: unknown = doc,
) {
  const fetcher = vi.fn(async (url: URL, init: RequestInit) => {
    expect(init.credentials).toBe('omit')
    expect(init.redirect).toBe('error')
    if (url.host === 'public.api.bsky.app') {
      expect(url.searchParams.get('handle')).toBe(handle)
      return Response.json({ did })
    }
    if (url.host === 'plc.directory') return Response.json(identity)
    expect(url.origin).toBe(endpoint)
    expect(url.searchParams.get('repo')).toBe(did)
    return Response.json(page(url.searchParams.get('collection')!, url.searchParams.get('cursor')))
  })
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}

afterEach(() => vi.unstubAllGlobals())

it('keeps all four examples, follows cursors and separates credits from artist saves', async () => {
  const requests = fixture((name, cursor) => {
    if (name === artist.$type) return { records: [save(artist, '3jzfcijpj2z2a')] }
    if (name === release.$type) return { records: [save(release, '3jzfcijpj2z2b')] }
    return cursor === 'next'
      ? { records: [save(bohemian, '3jzfcijpj2z2d')] }
      : { records: [save(northPier)], cursor: 'next' }
  })
  const { Tracks, Releases, Artists } = await loadLibrary('@' + handle)
  expect(requests).toHaveBeenCalledTimes(6)
  expect(Artists.saves.map((s) => s.value)).toEqual([artist])
  expect(Releases.saves.map((s) => s.value)).toEqual([release])
  expect(Tracks.saves.map((s) => s.value)).toEqual([northPier, bohemian])
  expect(Tracks.saves[0].uri).toBe(save(northPier).uri)
  expect(recordingId(Tracks.saves[0].value)).toBeUndefined()
  expect(credits(Tracks.saves[1].value.artistCredits)).toBe('Queen')
  expect(Tracks).toMatchObject({ interrupted: false, skipped: 0 })
})

it('retains the original save but reports repeated cursors, addresses and a failed collection', async () => {
  fixture((name) => {
    if (name === artist.$type) throw new Error('offline')
    if (name === release.$type) return { records: [] }
    return { records: [save(northPier)], cursor: 'loop' }
  })
  const { Artists, Releases, Tracks } = await loadLibrary(handle)
  expect(Artists).toEqual({ saves: [], skipped: 0, interrupted: true })
  expect(Releases).toEqual({ saves: [], skipped: 0, interrupted: false })
  expect(Tracks).toMatchObject({ skipped: 1, interrupted: true })
  expect(Tracks.saves).toHaveLength(1)
})

it('keeps valid data on a failed second page and rejects malformed values and addresses', async () => {
  const valid = {
    ...bohemian,
    catalogueIds: ['catalogue.example:abc:XYZ'],
    release: { title: 'Album' },
    savedAt: '2024-02-29T11:00:00Z',
  }
  const bad = [
    null,
    { ...save(northPier), uri: 'at://wrong/' + northPier.$type + '/' + key },
    save(northPier, 'invalid'),
    { ...save(northPier), cid: '' },
    ...[
      {},
      artist,
      { ...northPier, $type: undefined },
      { ...northPier, title: '  ' },
      { ...northPier, release: { title: ' ' } },
      { ...bohemian, durationMs: 0 },
      { ...northPier, artistCredits: [{ name: '  ' }] },
      { ...bohemian, savedAt: '2026-02-31T01:02:03Z' },
      { ...northPier, version: ' ' },
      { ...northPier, catalogueIds: ['musicbrainz.org:bad'] },
    ].map((value) => ({ ...save(northPier), value })),
  ]
  fixture((name, cursor) => {
    if (cursor) throw new Error('Failed page')
    return name !== northPier.$type
      ? { records: [] }
      : { records: [...bad, save(valid)], cursor: 'next' }
  })
  const { Tracks, Releases } = await loadLibrary(handle)
  expect(Tracks.skipped).toBe(bad.length)
  expect(Tracks.interrupted).toBe(true)
  expect(Tracks.saves.map((s) => s.value)).toEqual([valid])
  expect(Releases.saves).toEqual([])
})

it('rejects another handle before resolving it', async () => {
  const requests = fixture()
  await expect(loadLibrary('other.test')).rejects.toThrow()
  expect(requests).not.toHaveBeenCalled()
})

it.each([
  { ...doc, id: 'did:plc:other' },
  { ...doc, alsoKnownAs: ['at://another.test', 'at://' + handle] },
  { ...doc, service: [{ ...pds, serviceEndpoint: endpoint + '.example' }] },
  { ...doc, service: [{ ...pds, id: 'did:plc:other#atproto_pds' }] },
])('verifies the DID, primary handle and PDS before reading', async (invalid) => {
  const requests = fixture(undefined, invalid)
  await expect(loadLibrary(handle)).rejects.toThrow()
  expect(requests).toHaveBeenCalledTimes(2)
})

it('preserves credit order, joining text and empty joins', () => {
  expect(
    credits([
      { name: 'A', joinPhrase: '' },
      { name: 'B' },
      { name: 'C', joinPhrase: ' & ' },
      { name: 'D' },
    ]),
  ).toBe('AB, C & D')
})
