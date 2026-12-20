import type { OAuthSession } from '@atproto/oauth-client-browser'
import { collections, type Track } from '../library/library'
import type { TrackWriters } from '../library/TrackWriter'
import { trackScope, updateScope, deleteScope } from './oauth'

export function trackWriters(
  session: Pick<OAuthSession, 'sub' | 'fetchHandler'>,
  scope: string,
): TrackWriters {
  const grants = scope.split(' ')
  const writers: TrackWriters = {}
  if (grants.includes(trackScope))
    writers.createTrack = ({ rkey, value }, signal) =>
      write('createRecord', { rkey, record: value }, signal)
  if (grants.includes(updateScope))
    writers.updateTrack = ({ rkey, value, cid }, signal) =>
      write('putRecord', { rkey, record: value, swapRecord: cid }, signal)
  if (grants.includes(deleteScope))
    writers.deleteTrack = ({ rkey, cid }, signal) =>
      write('deleteRecord', { rkey, swapRecord: cid }, signal)
  return writers

  async function write(
    method: 'createRecord' | 'putRecord' | 'deleteRecord',
    fields: { rkey: string; record?: Track; swapRecord?: string },
    signal: AbortSignal,
  ) {
    await session.fetchHandler(`/xrpc/com.atproto.repo.${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repo: session.sub, collection: collections.track.$type, ...fields }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      redirect: 'error',
    })
  }
}
