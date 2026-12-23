import { lexStringify } from '@atproto/lex'
import type { RecordEvent, TapEvent } from '@atproto/tap'
import { checkDetails, publisher } from '../../shared/catalogue'
import {
  profile,
  recording,
  release,
} from '../../shared/generated/uk/co/jedthompson/music/catalogue'
import { isCatalogueRecordingUri } from '../../shared/identifiers'

function catalogueSchema(collection: string) {
  return [profile, recording, release].find((item) => item.$type === collection)
}

export function recordUri({ did, collection, rkey }: RecordEvent) {
  return `at://${did}/${collection}/${rkey}`
}

function checkRecord(value: profile.Main | recording.Main | release.Main) {
  if (value.$type === profile.$type) {
    if (!value.name.trim()) throw new Error('Missing artist name')
    return
  }
  checkDetails(value)
  if (value.$type === release.$type && !value.tracks.every(isCatalogueRecordingUri))
    throw new Error('Invalid recording address')
}

export function catalogueChange(event: TapEvent) {
  if (event.type !== 'record' || event.did !== publisher.did) return
  const schema = catalogueSchema(event.collection)
  if (!schema?.main.keySchema.matches(event.rkey)) return

  const uri = recordUri(event)
  const removal = { uri, cid: null, value: null }
  if (event.action === 'delete') return removal
  try {
    if (!event.cid?.trim()) throw new Error('Missing CID')
    const value = schema.$parse(event.record)
    checkRecord(value)
    return { uri, cid: event.cid, value: lexStringify(value) }
  } catch (error) {
    console.warn('Invalid replacement', uri, error)
    return removal
  }
}

export function describeEvent(event: TapEvent) {
  if (event.did !== publisher.did) throw new Error('Unexpected publisher ' + event.did)
  if (event.type === 'identity') return event

  const { id, type, action, rev, live, collection, rkey, record, cid } = event
  const schema = catalogueSchema(collection)
  if (!schema) throw new Error('Unexpected collection ' + collection)
  schema.main.keySchema.parse(rkey)
  const uri = recordUri(event)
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
