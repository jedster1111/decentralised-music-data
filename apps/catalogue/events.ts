import type { TapEvent } from '@atproto/tap'
import { publisher } from '../../shared/catalogue'
import {
  profile,
  recording,
  release,
} from '../../shared/generated/uk/co/jedthompson/music/catalogue'

export function describeEvent(event: TapEvent) {
  if (event.did !== publisher.did) throw new Error('Unexpected publisher ' + event.did)
  if (event.type === 'identity') return event

  const { id, type, action, rev, live, collection, rkey, record, cid } = event
  const schema = [profile, recording, release].find((item) => item.$type === collection)
  if (!schema) throw new Error('Unexpected collection ' + collection)
  schema.main.keySchema.parse(rkey)
  const uri = `at://${event.did}/${collection}/${rkey}`
  const change = { id, type, action, live, rev, uri }
  if (action === 'delete') return change
  if (!cid) throw new Error('Missing CID for ' + uri)

  const value = schema.$parse(record)
  switch (value.$type) {
    case profile.$type:
      return { ...change, cid, name: value.name }
    case recording.$type:
      return { ...change, cid, title: value.title }
    case release.$type:
      return { ...change, cid, title: value.title, tracks: value.tracks }
  }
}
