import { DatabaseSync } from 'node:sqlite'
import { expect, it, onTestFinished, vi } from 'vitest'
import profile from '../../examples/catalogue/profile/self.json'
import { catalogueRequest } from './api'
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
