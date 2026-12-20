import type { OAuthSession } from '@atproto/oauth-client-browser'
import { collections, type RecordValue, type ManagedCollection } from '../library/library'
import type { CollectionWriters, LibraryWriters } from '../library/LibraryWriter'
import { scopesFor, updateScope } from './oauth'

export function libraryWriters(
  session: Pick<OAuthSession, 'sub' | 'fetchHandler'>,
  scope: string,
): LibraryWriters {
  const grants = scope.split(' ')
  const writers: LibraryWriters = {
    track: forCollection('track'),
    release: forCollection('release'),
    artist: forCollection('artist'),
  }
  if (grants.includes(updateScope))
    writers.updateTrack = ({ rkey, value, cid }, signal) =>
      write('track', 'putRecord', { rkey, record: value, swapRecord: cid }, signal)
  return writers

  function forCollection(kind: ManagedCollection): CollectionWriters {
    const scopes = scopesFor(kind)
    const result: CollectionWriters = {}
    if (grants.includes(scopes.create))
      result.create = ({ rkey, value }, signal) =>
        write(kind, 'createRecord', { rkey, record: value }, signal)
    if (grants.includes(scopes.remove))
      result.remove = ({ rkey, cid }, signal) =>
        write(kind, 'deleteRecord', { rkey, swapRecord: cid }, signal)
    return result
  }

  async function write(
    kind: ManagedCollection,
    method: 'createRecord' | 'putRecord' | 'deleteRecord',
    fields: { rkey: string; record?: RecordValue; swapRecord?: string },
    signal: AbortSignal,
  ) {
    await session.fetchHandler(`/xrpc/com.atproto.repo.${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repo: session.sub, collection: collections[kind].$type, ...fields }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      redirect: 'error',
    })
  }
}
