import { TID } from '@atproto/common-web'
import { lexEquals } from '@atproto/lex'
import { collections, readSave, type Track, type Save } from '../library/library'
import type { CreateTrack, NewTrack } from '../library/TrackWriter'
import { loadTracksForWrite, readAfterWrite } from '../library/trackWrites'
import { testAccount } from '../session/testAccount'
import { membershipFor, withTrackIndex } from './trackMembership'

export type PreparedTrack = NewTrack & {
  id: string
  did: string
  uri: string
}

export function prepareTrack(did: string, id: string, track: Track): PreparedTrack {
  const rkey = TID.nextStr()
  const { key, value } = readSave('track', rkey, { ...track, savedAt: new Date().toISOString() })
  if (value.$type !== collections.track.$type) throw new Error('Expected a track')
  return { id, did, rkey, uri: 'at://' + did + '/' + key, value }
}

function atDraftAddress(saves: Save[], draft: PreparedTrack) {
  const saved = saves.find((save) => save.source?.uri === draft.uri)
  if (!saved) return
  return lexEquals(saved.value, draft.value) ? 'verified' : 'conflict'
}

export async function publishTrack(draft: PreparedTrack, create: CreateTrack, signal: AbortSignal) {
  if (draft.did !== testAccount.did || draft.value.$type !== collections.track.$type)
    throw new Error('Unexpected track destination')
  const before = await loadTracksForWrite(signal)
  const found = atDraftAddress(before.saves, draft)
  if (found) return { outcome: found, library: before } as const
  if (membershipFor(withTrackIndex(before), draft.id).existing)
    return { outcome: 'existing', library: before } as const

  const { rkey, value } = draft
  const after = await readAfterWrite(() => create({ rkey, value }, signal), signal)
  if (after) {
    const outcome = atDraftAddress(after.saves, draft)
    if (outcome) return { outcome, library: after } as const
  }
  return { outcome: 'uncertain' } as const
}
