import { TID } from '@atproto/common-web'
import { lexEquals } from '@atproto/lex'
import { collections, readSave, type Track, type Save } from '../library/library'
import { resolveIdentity } from '../reader/identity'
import { loadRepository } from '../reader/repository'
import { testAccount } from '../session/testAccount'
import { indexTracks, membershipFor } from './trackMembership'

export type PreparedTrack = {
  id: string
  did: string
  rkey: string
  uri: string
  value: Save['value']
}

export type CreateTrack = (draft: PreparedTrack, signal: AbortSignal) => Promise<Response>

export function prepareTrack(did: string, id: string, track: Track): PreparedTrack {
  const rkey = TID.nextStr()
  const { key, value } = readSave('track', rkey, { ...track, savedAt: new Date().toISOString() })
  return { id, did, rkey, uri: 'at://' + did + '/' + key, value }
}

export async function readTracks(did: string, signal: AbortSignal) {
  const identity = await resolveIdentity(did, signal)
  signal.throwIfAborted()
  const { saves, warnings } = await loadRepository(identity, signal, 'track')
  signal.throwIfAborted()
  const status = warnings.length ? ('incomplete' as const) : ('complete' as const)
  return { status, index: indexTracks(saves), saves }
}

function atDraftAddress(saves: Save[], draft: PreparedTrack) {
  const saved = saves.find((save) => save.source?.uri === draft.uri)
  if (!saved) return
  return lexEquals(saved.value, draft.value) ? 'verified' : 'conflict'
}

export async function publishTrack(draft: PreparedTrack, create: CreateTrack, signal: AbortSignal) {
  if (draft.did !== testAccount.did || draft.value.$type !== collections.track.$type)
    throw new Error('Unexpected track destination')
  const before = await readTracks(draft.did, signal)
  if (before.status !== 'complete') throw new Error('Incomplete track check')
  const found = atDraftAddress(before.saves, draft)
  if (found) return { outcome: found, library: before } as const
  if (membershipFor(before, draft.id).existing)
    return { outcome: 'existing', library: before } as const

  // A rejected request can still have committed. Only public readback confirms the save.
  await create(draft, signal).catch(() => undefined)
  const after = await readTracks(draft.did, signal).catch(() => undefined)
  if (after?.status === 'complete') {
    const outcome = atDraftAddress(after.saves, draft)
    if (outcome) return { outcome, library: after } as const
  }
  return { outcome: 'uncertain' } as const
}
