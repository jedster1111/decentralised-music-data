import { collections, type ManagedCollection, type RecordValue, type Track } from './library'
import type { Account } from '../../../shared/useSession'
import { permissionsFor } from '../session/oauth'
import { testAccount } from '../session/testAccount'

export type NewSave = { rkey: string; value: RecordValue }
type SaveTarget = { rkey: string; cid: string }

// Sending a request does not confirm a change. The caller verifies it by public readback.
export type CreateSave = (save: NewSave, signal: AbortSignal) => Promise<void>
export type UpdateTrack = (
  edit: SaveTarget & { value: Track },
  signal: AbortSignal,
) => Promise<void>
export type DeleteSave = (target: SaveTarget, signal: AbortSignal) => Promise<void>

export function repositoryWriter(account: Account, kind: ManagedCollection) {
  const allowed = permissionsFor(account.did === testAccount.did ? account.scope : undefined, kind)
  const create: CreateSave = ({ rkey, value }, signal) =>
    write('createRecord', { rkey, record: value }, signal)
  const remove: DeleteSave = ({ rkey, cid }, signal) =>
    write('deleteRecord', { rkey, swapRecord: cid }, signal)
  const update: UpdateTrack = ({ rkey, value, cid }, signal) =>
    write('putRecord', { rkey, record: value, swapRecord: cid }, signal)

  return {
    create: allowed.create ? create : undefined,
    remove: allowed.remove ? remove : undefined,
    update: allowed.update ? update : undefined,
  }

  async function write(
    method: 'createRecord' | 'putRecord' | 'deleteRecord',
    fields: { rkey: string; record?: RecordValue; swapRecord?: string },
    signal: AbortSignal,
  ) {
    await account.fetch(`/xrpc/com.atproto.repo.${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repo: account.did, collection: collections[kind].$type, ...fields }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      redirect: 'error',
    })
  }
}
