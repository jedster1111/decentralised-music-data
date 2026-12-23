import { DatabaseSync } from 'node:sqlite'
import type { RecordEvent } from '@atproto/tap'
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from 'vitest'
import profile from '../../examples/catalogue/profile/self.json'
import recording from '../../examples/catalogue/recording/3n5c54naqvk2l.json'
import release from '../../examples/catalogue/release/3n5c54naqvl2l.json'
import { recordUri } from './events'
import { edit, edition, song } from './fixtures'
import { createIndexer, getRecord, listRecords } from './index'

const uri = release.tracks[0]

function fixture() {
  const db = new DatabaseSync(':memory:')
  onTestFinished(() => db.close())
  const index = createIndexer(db)
  const ack = vi.fn(async () => {})
  return { db, ack, deliver: (event: RecordEvent) => index(event, { ack }) }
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
  const artist = {
    ...song,
    collection: 'uk.co.jedthompson.music.catalogue.profile',
    rkey: 'self',
    record: profile,
  } satisfies RecordEvent
  await deliver({ ...artist, record: { ...profile, name: ' ' } })
  expect(listRecords(db)).toEqual([])
  await deliver({ ...artist, id: 5 })
  expect(getRecord(db, recordUri(artist))?.value).toEqual(profile)
})
