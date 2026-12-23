import { DatabaseSync } from 'node:sqlite'
import type { RecordEvent, TapEvent } from '@atproto/tap'
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from 'vitest'
import profile from '../../examples/catalogue/profile/self.json'
import recording from '../../examples/catalogue/recording/3n5c54naqvk2l.json'
import release from '../../examples/catalogue/release/3n5c54naqvl2l.json'
import { recordUri } from './events'
import { catalogueRequest } from './api'
import { edit, edition, identity, song } from './fixtures'
import { createIndexer, getRecord, listRecords } from './index'
import { findArtists, openArtist } from './queries'
import type { Mode } from './tap'

const uri = release.tracks[0]
const artist = {
  ...song,
  collection: 'uk.co.jedthompson.music.catalogue.profile',
  rkey: 'self',
  record: profile,
} satisfies RecordEvent

function fixture(mode: Mode = 'start') {
  const db = new DatabaseSync(':memory:')
  onTestFinished(() => db.close())
  const index = createIndexer(db, mode)
  const ack = vi.fn(async () => {})
  return { db, ack, deliver: (event: TapEvent) => index(event, { ack }) }
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

it('keeps a release and its ordered references before the recording arrives', async () => {
  const { db, deliver } = fixture()
  const tracks = [uri, uri.replace(song.did, 'did:web:example.org'), uri]
  const record = { ...release, tracks }
  await deliver({ ...edition, record })
  expect(getRecord(db, recordUri(edition))?.value).toEqual(record)
  expect(getRecord(db, uri)).toBeNull()
  await deliver(song)
  expect(getRecord(db, uri)?.value).toEqual(recording)
  expect(listRecords(db)).toHaveLength(2)
})

it('acknowledges duplicates without reverting a newer edit or resurrecting a deletion', async () => {
  const { db, ack, deliver } = fixture()
  await deliver(song)
  await deliver(edit)
  await deliver(edit)
  await deliver(song)
  expect(listRecords(db)).toEqual([{ uri, cid: edit.cid }])
  expect(getRecord(db, uri)).toEqual({ uri, cid: edit.cid, value: edit.record })
  await deliver({ ...song, id: 6, action: 'delete', cid: undefined, record: undefined })
  await deliver(edit)
  expect(getRecord(db, uri)).toBeNull()
  expect(listRecords(db)).toEqual([])
  expect(ack).toHaveBeenCalledTimes(6)
})

it('commits before acknowledging and leaves failed SQLite writes available for retry', async () => {
  const { db, ack, deliver } = fixture()
  ack.mockImplementationOnce(async () => {
    expect(getRecord(db, uri)?.cid).toBe(song.cid)
    expect(db.isTransaction).toBe(false)
  })
  await deliver(song)
  db.exec('PRAGMA query_only = ON')
  await expect(deliver(edit)).rejects.toThrow(/readonly/)
  expect(ack).toHaveBeenCalledTimes(1)
  expect(getRecord(db, uri)?.cid).toBe(song.cid)
  db.exec('PRAGMA query_only = OFF')
  await deliver(edit)
  expect(getRecord(db, uri)?.cid).toBe(edit.cid)
  expect(ack).toHaveBeenCalledTimes(2)
})

it('hides invalid replacements before acknowledgement and continues with unrelated records', async () => {
  const { db, ack, deliver } = fixture()
  await deliver(song)
  ack.mockImplementationOnce(async () => {
    expect(getRecord(db, uri)).toBeNull()
  })
  await deliver({ ...edit, record: { $type: recording.$type, title: 'Missing sources' } })
  await deliver(song)
  await deliver(edition)
  expect(listRecords(db)).toEqual([{ uri: recordUri(edition), cid: edition.cid }])
  expect(ack).toHaveBeenCalledTimes(4)
  await deliver({ ...edit, id: 6 })
  expect(getRecord(db, uri)?.cid).toBe(edit.cid)
})

it('rejects a release containing one AT URI that does not identify a catalogue recording', async () => {
  const { db, ack, deliver } = fixture()
  await deliver(edition)
  const record = { ...release, tracks: [uri, recordUri(edition)] }
  await deliver({ ...edition, id: 5, action: 'update', record })
  expect(listRecords(db)).toEqual([])
  expect(ack).toHaveBeenCalledTimes(2)
})

it('skips other publishers, collections, malformed keys and blank labels', async () => {
  const { db, deliver } = fixture()
  await deliver({ ...song, did: 'did:web:example.org' })
  await deliver({ ...song, collection: 'app.bsky.feed.post' })
  await deliver({ ...song, rkey: 'not-a-tid' })
  await deliver({ ...song, record: { ...recording, title: ' ' } })
  await deliver({ ...artist, record: { ...profile, name: ' ' } })
  expect(listRecords(db)).toEqual([])
  await deliver({ ...artist, id: 5 })
  expect(getRecord(db, recordUri(artist))?.value).toEqual(profile)
})

it('discovers only valid self profiles, never a credited name or malformed DID', async () => {
  const { db, deliver } = fixture('discover')
  const did = 'did:web:other.example'
  const other = { ...artist, did } as const
  await deliver({ ...identity, did })
  const artistCredits = [{ name: profile.name }]
  await deliver({ ...edition, did, record: { ...release, artistCredits } })
  await deliver({ ...other, rkey: 'another' })
  await deliver({ ...identity, did: 'did:web:bad%zz' })
  await deliver({ ...other, did: 'did:web:bad%zz' })
  expect(listRecords(db)).toHaveLength(1)
  expect(findArtists(db, 'tide')).toEqual([])
  await deliver(other)
  expect(findArtists(db, 'tide')).toEqual([{ name: profile.name, did }])
  await deliver({ ...other, id: 5, record: { ...profile, name: 1 } })
  expect(findArtists(db, 'tide')).toEqual([])
  await deliver({ ...other, id: 6 })
  await deliver({ ...other, id: 7, action: 'delete', record: undefined, cid: undefined })
  await deliver({ ...other, id: 6 })
  expect(openArtist(db, did)).toBeNull()
  expect(findArtists(db, 'tide')).toEqual([])
})

it('requires an active identity in discovery, even for the configured DID', async () => {
  const { db, deliver } = fixture('discover')
  await deliver(artist)
  expect(findArtists(db, 'tide')).toEqual([])
  await deliver(identity)
  expect(findArtists(db, 'tide')).toHaveLength(1)
  await deliver({ ...identity, id: 5, status: 'suspended', isActive: false })
  await deliver(identity)
  await deliver({ ...artist, id: 6 })
  expect(findArtists(db, 'tide')).toEqual([])
  expect(openArtist(db, song.did)).toBeNull()
  expect(getRecord(db, recordUri(artist))?.value).toEqual(profile)
  await deliver({ ...identity, id: 7 })
  expect(findArtists(db, 'tide')).toHaveLength(1)
})

it('keeps older configured profiles visible until inactivity is known', async () => {
  const { db, deliver, ack } = fixture()
  await deliver(artist)
  db.exec('DROP VIEW profiles; DROP TABLE accounts')
  expect(findArtists(db, 'tide')).toHaveLength(1)
  const restart = createIndexer(db)
  expect(findArtists(db, 'tide')).toHaveLength(1)
  await restart({ ...identity, isActive: false, status: 'deactivated' }, { ack })
  expect(findArtists(db, 'tide')).toEqual([])
})

it('applies discovery rules on restart without rewriting the indexed profile', async () => {
  const { db, deliver } = fixture()
  await deliver(artist)
  createIndexer(db, 'discover')
  expect(findArtists(db, 'tide')).toEqual([])
  expect(getRecord(db, recordUri(artist))?.value).toEqual(profile)
})

it('checks the release and each recording owner independently in discovery', async () => {
  const { db, deliver } = fixture('discover')
  const guest = { ...edition, did: 'did:web:guest.example' } as const
  const sources = [{ url: 'https://example.com/recording' }]
  const artistCredits = [{ name: 'Explicit credit' }]
  await deliver({ ...song, record: { ...recording, sources, artistCredits } })
  await deliver(edition)
  await deliver(guest)
  await deliver(artist)
  await deliver({ ...identity, did: guest.did })

  function read(item: RecordEvent) {
    return catalogueRequest(db, 'GET', '/release?uri=' + encodeURIComponent(recordUri(item)))
  }
  function check(active: boolean) {
    const status = active ? 200 : 404
    expect(catalogueRequest(db, 'GET', '/artist?did=' + song.did).status).toBe(status)
    expect(read(edition).status).toBe(status)
    // The other publisher is active but has no profile of their own.
    expect(read(guest)).toMatchObject({
      status: 200,
      body: {
        publisher: { name: null },
        tracks: [{ position: 1, uri, recording: active ? { artistCredits, sources } : null }],
      },
    })
  }
  check(false)
  await deliver(identity)
  check(true)
  await deliver({ ...identity, id: 5, isActive: false, status: 'deactivated' })
  check(false)
  await deliver({ ...identity, id: 6 })
  check(true)
  await deliver({ ...identity, id: 7, isActive: false, status: 'deleted' })
  expect(listRecords(db)).toEqual([{ uri: recordUri(guest), cid: guest.cid }])
  await deliver({ ...identity, id: 8 })
  await deliver(song)
  await deliver(edition)
  check(false)
  await deliver({ ...song, id: 9 })
  expect(read(guest).body).toMatchObject({ tracks: [{ recording: { title: recording.title } }] })
})
