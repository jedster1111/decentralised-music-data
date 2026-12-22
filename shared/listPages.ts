import { getJson } from './http'
import type { Identity } from './identity'

export async function* listPages(
  { did, pds }: Identity,
  collection: string,
  signal: AbortSignal,
): AsyncGenerator<unknown[]> {
  const url = new URL('/xrpc/com.atproto.repo.listRecords', pds)
  url.search = new URLSearchParams({ repo: did, collection, limit: '100' }).toString()
  const cursors = new Set<string>()

  while (true) {
    const { records, cursor } = await getJson(url, 'Couldn’t read ' + collection, signal)
    if (!Array.isArray(records)) throw new Error('Missing records for ' + collection)

    yield records
    if (cursor === undefined) break
    if (typeof cursor !== 'string' || !cursor || cursors.has(cursor)) {
      throw new Error('Invalid pagination cursor for ' + collection)
    }
    cursors.add(cursor)
    url.searchParams.set('cursor', cursor)
  }
}
