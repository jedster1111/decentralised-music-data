import { DatabaseSync, StatementSync } from 'node:sqlite'
import { expect, it, onTestFinished, vi } from 'vitest'
import profile from '../../examples/catalogue/profile/self.json'
import { catalogueRequest, targetBytes } from './api'
import { limits } from './queries'
import { feedStatus } from './tap'
import { recordUri } from './events'
import { edition, song } from './fixtures'
import { createIndexer } from './index'

const other = 'did:web:other.example'
const releaseUri = recordUri(edition)
const trackUri = recordUri(song)
const profileUri = `at://${song.did}/${profile.$type}/self`
const releasePath = '/release?uri=' + encodeURIComponent(releaseUri)

function fixture() {
  const db = new DatabaseSync(':memory:')
  onTestFinished(() => db.close())
  createIndexer(db)
  // Populate the read side independently of the single-publisher Tap subscription.
  const insert = db.prepare('INSERT OR REPLACE INTO latest VALUES (?, 1, ?, ?)')
  function put(uri: string, value: unknown) {
    insert.run(uri, 'test', JSON.stringify(value))
  }
  const get = (path: string) => catalogueRequest(db, 'GET', path)
  return { db, put, get }
}

it('keeps identical profile names and record keys separate by publisher', () => {
  const { get, put } = fixture()
  for (const did of [song.did, other] as const) {
    const uri = recordUri({ ...edition, did })
    const track = recordUri({ ...song, did })
    put(profileUri.replace(song.did, did), profile)
    put(uri, { ...edition.record, title: did, tracks: [track] })
    put(track, { ...song.record, title: did })
    expect(get('/artist?did=' + did)).toEqual({
      status: 200,
      body: { artist: { name: profile.name, did }, releases: [{ uri, title: did }] },
    })
    expect(get('/release?uri=' + encodeURIComponent(uri)).body).toMatchObject({
      publisher: { name: profile.name, did },
      tracks: [{ uri: track, recording: { title: did } }],
    })
  }
  expect(get('/artists?q=+tiDE+')).toEqual({
    status: 200,
    body: { artists: [song.did, other].map((did) => ({ name: profile.name, did })) },
  })
  expect(get('/artists?q=%25')).toEqual({ status: 200, body: { artists: [] } })
})

it('keeps repeats, missing positions and recordings without links distinct', () => {
  const { get, put } = fixture()
  const missing = trackUri.replace(song.did, other)
  const recording = { title: song.record.title, artistCredits: null, sources: [] }
  put(releaseUri, { ...edition.record, tracks: [trackUri, missing, trackUri] })
  put(trackUri, song.record)
  expect(get(releasePath)).toEqual({
    status: 200,
    body: {
      uri: releaseUri,
      title: edition.record.title,
      publisher: { did: song.did, name: null },
      artistCredits: null,
      tracks: [
        { position: 1, uri: trackUri, recording },
        { position: 2, uri: missing, recording: null },
        { position: 3, uri: trackUri, recording },
      ],
    },
  })
  put(missing, song.record)
  put(profileUri.replace(song.did, other), { ...profile, name: 'Guest' })
  expect(get(releasePath).body).toMatchObject({
    tracks: [{}, { recording: { artistCredits: [{ name: 'Guest' }] } }, {}],
  })
})

it('uses current profile defaults and preserves each explicit credit independently', () => {
  const { get, put } = fixture()
  const artistCredits = [{ name: 'Guest', joinPhrase: ' & ' }, { name: 'Band' }]
  const sources = [{ url: 'https://music.apple.com/gb/song/281953327' }]
  put(profileUri, profile)
  put(releaseUri, { ...edition.record, artistCredits })
  put(trackUri, { ...song.record, sources })
  for (const name of [profile.name, 'Renamed']) {
    put(profileUri, { ...profile, name })
    expect(get(releasePath).body).toMatchObject({
      artistCredits,
      tracks: [{ recording: { artistCredits: [{ name }], sources } }],
    })
  }
  put(releaseUri, edition.record)
  put(trackUri, { ...song.record, artistCredits })
  expect(get(releasePath).body).toMatchObject({
    artistCredits: [{ name: 'Renamed' }],
    tracks: [{ recording: { artistCredits } }],
  })
  for (const q of ['Guest', 'tide'])
    expect(get('/artists?q=' + q)).toEqual({ status: 200, body: { artists: [] } })
})

it('rejects invalid input, unknown routes and writes separately from missing records', () => {
  const { db, get } = fixture()
  for (const path of [
    '/artists',
    '/artists?q=+++',
    '/artists?q=a&q=b',
    '/artist?did=example.org',
    '/artist?did=did:web:a%25zz',
    '/release?uri=' + trackUri,
    releasePath + '%23%2Ffragment',
    releasePath + '%3Fx',
    releasePath + '/extra',
    releasePath.replace(edition.rkey, 'invalid'),
    '/release?uri=' + releaseUri.replace(song.did, 'example.org'),
  ])
    expect(get(path).status, path).toBe(400)
  expect(get('/artist?did=' + song.did).status).toBe(404)
  expect(get(releasePath).status).toBe(404)
  expect(get('/unknown').status).toBe(404)
  expect(catalogueRequest(db, 'POST', releasePath).status).toBe(405)
})

it('reports an unavailable index instead of a successful empty response', () => {
  const { db, get } = fixture()
  db.exec('DROP VIEW records')
  using error = vi.spyOn(console, 'error').mockImplementation(() => {})
  for (const path of ['/artists?q=tide', '/artist?did=' + song.did, releasePath])
    expect(get(path)).toEqual({ status: 503, body: { error: 'Catalogue index unavailable' } })
  expect(error).toHaveBeenCalledTimes(3)
})

const artistPath = '/artist?did=' + song.did

it('limits request targets before lookup and handles probes independently', () => {
  const { get, db } = fixture()
  const target = '/artists?q=a'
  for (const offset of [-1, 0, 1])
    expect(get(target.padEnd(targetBytes + offset, 'a')).status).toBe(offset > 0 ? 414 : 200)
  using prepare = vi.spyOn(db, 'prepare')
  expect(get('/artists?q=+').status).toBe(400)
  expect(get('/artists?q=a&q=a').status).toBe(400)
  expect(prepare).not.toHaveBeenCalled()
  expect(get('/ready').status).toBe(200)
  expect(get('/feed').body).toMatchObject({ state: 'snapshot' })
  const feed = feedStatus('discover')
  expect(catalogueRequest(db, 'GET', '/feed', feed).status).toBe(503)
  feed.state = 'connected'
  expect(catalogueRequest(db, 'GET', '/feed', feed).status).toBe(200)
  db.exec('DROP VIEW records')
  using log = vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(get('/ready').status).toBe(503)
  expect(get('/health').status).toBe(200)
  expect(log).toHaveBeenCalledWith('Catalogue index unavailable')
})

it('counts profile candidates before filtering by name or activity, even on a miss', () => {
  const { get, put, db } = fixture()
  const key = (i: number) => profileUri.replace(song.did, 'did:web:band' + i + '.example')
  for (let i = 1; i <= limits.candidates + 1; i++) {
    put(key(i), profile)
    if (i < limits.candidates - 1) continue
    using scan = vi.spyOn(StatementSync.prototype, 'all')
    using point = vi.spyOn(StatementSync.prototype, 'get')
    for (const q of ['t', 'miss']) {
      const result = get('/artists?q=' + q)
      expect(result.status).toBe(i > limits.candidates ? 422 : 200)
      if ('artists' in result.body) expect(result.body.artists).toHaveLength(q === 't' ? i : 0)
    }
    expect(scan.mock.results.map(({ value }) => value.length)).toEqual([i, i])
    expect(point.mock.calls.filter((args) => args.length === 2)).toHaveLength(
      i > limits.candidates ? 0 : i * 2,
    )
  }
  db.exec('INSERT INTO accounts SELECT uri, 1, 0 FROM latest')
  expect(get('/artists?q=t').status).toBe(422)
  db.exec('UPDATE latest SET cid = NULL, value = NULL')
  put(profileUri, profile)
  expect(get('/artists?q=t').status).toBe(200)
  db.exec('DROP INDEX profile_keys')
  expect(get('/artists?q=t').status).toBe(422)
})

it('limits one publisher’s editions without scanning deleted ones on a current index', () => {
  const { get, put, db } = fixture()
  put(profileUri, profile)
  for (let i = 1; i <= limits.candidates + 1; i++) {
    put(releaseUri + i, edition.record)
    if (i < limits.candidates - 1) continue
    const result = get(artistPath)
    expect(result.status).toBe(i > limits.candidates ? 422 : 200)
    if ('releases' in result.body) expect(result.body.releases).toHaveLength(i)
  }
  db.exec("UPDATE latest SET cid=NULL, value=NULL WHERE uri GLOB '*/" + edition.collection + "/*'")
  put(releaseUri, edition.record)
  expect(get(artistPath).status).toBe(200)
  db.exec('DROP INDEX record_keys')
  expect(get(artistPath).status).toBe(422)
  expect(get(releasePath).status).toBe(200)
})

it('counts positions before expanding and fetches each recording once, including missing ones', () => {
  const { get, put } = fixture()
  const missing = trackUri.replace(song.did, other)
  put(trackUri, song.record)
  for (const count of [limits.positions - 1, limits.positions, limits.positions + 1]) {
    const tracks = Array.from({ length: count }, (_, i) => (i % 2 ? missing : trackUri))
    put(releaseUri, { ...edition.record, tracks })
    using point = vi.spyOn(StatementSync.prototype, 'get')
    const result = get(releasePath)
    const over = count > limits.positions
    expect(result.status).toBe(over ? 422 : 200)
    for (const uri of [trackUri, missing, profileUri])
      expect(point.mock.calls.filter((args) => args[1] === uri)).toHaveLength(over ? 0 : 1)
    if ('tracks' in result.body) expect(result.body.tracks).toHaveLength(count)
  }
  put(releaseUri, edition.record)
  expect(get(releasePath).status).toBe(200)
})

function bytes(value: unknown) {
  return Buffer.byteLength(JSON.stringify(value))
}

it('charges the cumulative SQLite input even when fields do not appear on the wire', () => {
  const { get, put } = fixture()
  const stored = { ...song.record, extra: 'é' }
  put(releaseUri, edition.record)
  const size = bytes(stored) + bytes(edition.record)
  for (const offset of [-1, 0, 1]) {
    put(trackUri, {
      ...stored,
      extra: stored.extra + 'x'.repeat(limits.recordBytes - size + offset),
    })
    expect(get(releasePath).status).toBe(offset > 0 ? 422 : 200)
  }
  put(trackUri, song.record)
  expect(get(releasePath).status).toBe(200)
})

it('counts exact encoded bytes for repeated multibyte credits, many sources, gaps and guest tracks', () => {
  const { get, put } = fixture()
  const guest = trackUri.replace(song.did, other)
  const missing = trackUri.replace(song.did, 'did:web:missing.example')
  const tracks = [...Array(64).fill(trackUri), missing, guest]
  put(trackUri, {
    ...song.record,
    artistCredits: [{ name: '海'.repeat(512) }],
    sources: Array(100).fill({ url: 'https://example.com/music' }),
  })
  put(releaseUri, { ...edition.record, tracks })
  const source = { url: 'https://example.com/' + 'z'.repeat(700) }
  const sources = [source]
  const guestSong = { ...song.record, sources }
  put(guest, guestSong)
  const extra = limits.responseBytes - bytes(get(releasePath).body)
  const increment = bytes(source) + 1
  sources.push(...Array(Math.floor(extra / increment)).fill(source))
  for (const offset of [-1, 0, 1]) {
    sources[0] = { url: source.url + 'x'.repeat((extra % increment) + offset) }
    put(guest, guestSong)
    const result = get(releasePath)
    expect(result.status).toBe(offset > 0 ? 422 : 200)
    if (offset <= 0) expect(bytes(result.body)).toBe(limits.responseBytes + offset)
  }
  put(releaseUri, edition.record)
  expect(get(releasePath).status).toBe(200)
})
