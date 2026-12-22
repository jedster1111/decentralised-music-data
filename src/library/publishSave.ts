import { TID } from '@atproto/common-web'
import { lexEquals } from '@atproto/lex'
import { readSave, type RecordValue, type ManagedCollection, type Save } from './library'
import type { CreateSave, NewSave } from './LibraryWriter'
import { loadForWrite, readAfterWrite } from './writeChecks'
import { testAccount } from '../session/testAccount'
import { indexSaves, membershipId } from './membership'

export type PreparedSave = NewSave & {
  id: string
  did: string
  uri: string
}

function readDraft(kind: ManagedCollection, did: string, id: string, rkey: string, raw: unknown) {
  const { key, value } = readSave(kind, rkey, raw)
  if (did !== testAccount.did) throw new Error('Unexpected save destination')
  if (!value.catalogueIds?.includes(membershipId(id)))
    throw new Error('The save does not identify the selected item')
  return { id, did, rkey, uri: 'at://' + did + '/' + key, value }
}

export function prepareSave(
  kind: ManagedCollection,
  did: string,
  id: string,
  item: RecordValue,
): PreparedSave {
  return readDraft(kind, did, id, TID.nextStr(), { ...item, savedAt: new Date().toISOString() })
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
  // A retry may arrive with an already prepared draft.
  const { rkey, value, uri } = readDraft(kind, draft.did, draft.id, draft.rkey, draft.value)
  if (draft.uri !== uri) throw new Error('Unexpected save destination')
  const before = await loadForWrite(kind, signal)
  const found = atDraftAddress(before.saves, draft)
  if (found) return { outcome: found, library: before } as const
  const index = indexSaves(kind, before.saves)
  if (value.catalogueIds?.some((id) => index.has(id)))
    return { outcome: 'existing', library: before } as const

  const after = await readAfterWrite(kind, () => create({ rkey, value }, signal), signal)
  if (after) {
    const outcome = atDraftAddress(after.saves, draft)
    if (outcome) return { outcome, library: after } as const
  }
  return { outcome: 'uncertain' } as const
}
