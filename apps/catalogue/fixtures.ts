import type { IdentityEvent, RecordEvent } from '@atproto/tap'
import recording from '../../examples/catalogue/recording/3n5c54naqvk2l.json'
import release from '../../examples/catalogue/release/3n5c54naqvl2l.json'

export const song = {
  id: 4,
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

export const edition = {
  ...song,
  id: 3,
  collection: 'uk.co.jedthompson.music.catalogue.release',
  rkey: '3n5c54naqvl2l',
  record: release,
  cid: 'single',
} satisfies RecordEvent

export const edit = {
  ...song,
  id: 5,
  action: 'update',
  live: true,
  rev: 'second',
  record: { ...recording, title: 'New title', extra: 'preserved' },
  cid: 'edited',
} satisfies RecordEvent

export const identity = {
  id: 1,
  type: 'identity',
  did: song.did,
  handle: 'thetidetables.bsky.social',
  isActive: true,
  status: 'active',
} satisfies IdentityEvent
