import { TID } from '@atproto/common-web'
import { lexEquals } from '@atproto/lex'
import {
  collections,
  readSave,
  type RecordValue,
  type ManagedCollection,
  type Save,
} from './library'
import type { CreateSave, NewSave } from './LibraryWriter'
import { loadForWrite, readAfterWrite } from './writeChecks'
import { testAccount } from '../session/testAccount'
import { membershipFor, withIndex } from './membership'

export type PreparedSave = NewSave & {
  id: string
  did: string
  uri: string
}

export function prepareSave(
  kind: ManagedCollection,
  did: string,
  id: string,
  item: RecordValue,
): PreparedSave {
  const rkey = TID.nextStr()
  const { key, value } = readSave(kind, rkey, { ...item, savedAt: new Date().toISOString() })
  return { id, did, rkey, uri: 'at://' + did + '/' + key, value }
}

export function atDraftAddress(saves: Save[], draft: PreparedSave) {
  const saved = saves.find((save) => save.source?.uri === draft.uri)
  if (!saved) return
  return lexEquals(saved.value, draft.value) ? 'verified' : 'conflict'
}

export async function publishSave(
  kind: ManagedCollection,
  draft: PreparedSave,
  create: CreateSave,
  signal: AbortSignal,
) {
  if (draft.did !== testAccount.did || draft.value.$type !== collections[kind].$type)
    throw new Error('Unexpected save destination')
  const before = await loadForWrite(kind, signal)
  const found = atDraftAddress(before.saves, draft)
  if (found) return { outcome: found, library: before } as const
  if (membershipFor(withIndex(kind, before), draft.id).existing)
    return { outcome: 'existing', library: before } as const

  const { rkey, value } = draft
  // A retry can arrive with an already prepared draft. Check what will actually be sent.
  readSave(kind, rkey, value)
  const after = await readAfterWrite(kind, () => create({ rkey, value }, signal), signal)
  if (after) {
    const outcome = atDraftAddress(after.saves, draft)
    if (outcome) return { outcome, library: after } as const
  }
  return { outcome: 'uncertain' } as const
}
