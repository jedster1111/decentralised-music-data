import type { RecordEvent } from '@atproto/tap'
import { expect, it } from 'vitest'
import profile from '../../examples/catalogue/profile/self.json'
import recording from '../../examples/catalogue/recording/3n5c54naqvk2l.json'
import release from '../../examples/catalogue/release/3n5c54naqvl2l.json'
import { describeEvent } from './events'

const backfill = {
  id: 2,
  type: 'record',
  did: 'did:plc:ghxhnq7kuk2yazw23k3tnoau',
  action: 'create',
  live: false,
  rev: 'first',
  collection: 'uk.co.jedthompson.music.catalogue.recording',
  rkey: '3n5c54naqvk2l',
  record: recording,
  cid: 'original',
} satisfies RecordEvent

it('links a backfilled release to the same recording across a live title change', () => {
  const single = describeEvent({
    ...backfill,
    collection: 'uk.co.jedthompson.music.catalogue.release',
    rkey: '3n5c54naqvl2l',
    record: release,
  })
  expect(single).toMatchObject({ title: release.title, tracks: release.tracks })
  const uri = release.tracks[0]
  expect(describeEvent(backfill)).toMatchObject({ uri, live: false, cid: 'original' })
  const update = describeEvent({
    ...backfill,
    id: 3,
    action: 'update',
    live: true,
    rev: 'second',
    cid: 'edited',
    record: { ...recording, title: 'New title' },
  })
  expect(update).toMatchObject({
    uri,
    id: 3,
    live: true,
    action: 'update',
    cid: 'edited',
    title: 'New title',
  })
})

it('reports profile changes and deletions without requiring a deleted record', () => {
  const artist = {
    ...backfill,
    collection: 'uk.co.jedthompson.music.catalogue.profile',
    rkey: 'self',
    record: profile,
  } satisfies RecordEvent
  expect(describeEvent(artist)).toMatchObject({ name: profile.name })
  const deletion = describeEvent({ ...artist, action: 'delete', cid: undefined, record: undefined })
  expect(deletion).toMatchObject({ action: 'delete', uri: expect.stringMatching(/profile\/self$/) })
  expect(deletion).not.toHaveProperty('cid')
})

it('flags unexpected repositories and collections and malformed records', () => {
  expect(() => describeEvent({ ...backfill, did: 'did:web:example.org' })).toThrow(
    'Unexpected publisher',
  )
  expect(() => describeEvent({ ...backfill, collection: 'app.bsky.feed.post' })).toThrow(
    'Unexpected collection',
  )
  expect(() => describeEvent({ ...backfill, record: release })).toThrow()
  expect(() => describeEvent({ ...backfill, rkey: 'wrong' })).toThrow()
  expect(() => describeEvent({ ...backfill, cid: undefined })).toThrow('Missing CID')
})
