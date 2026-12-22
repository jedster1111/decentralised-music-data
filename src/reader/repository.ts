import { getJson, isObject } from '../http'
import type { Identity } from './identity'
import { collections, readRepositorySave, type Save } from '../library/library'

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

function readRecord(
  record: unknown,
  name: string,
  collection: string,
  prefix: string,
  seen: ReadonlySet<string>,
) {
  if (
    !isObject(record) ||
    typeof record.uri !== 'string' ||
    !record.uri.startsWith(prefix) ||
    typeof record.cid !== 'string' ||
    !record.cid
  )
    return 'Invalid record address or missing CID in ' + collection
  const { uri, cid } = record
  if (seen.has(uri)) return 'Repeated address ' + uri
  try {
    const save = readRepositorySave(name, uri.slice(prefix.length), record.value)
    return { ...save, source: { uri, cid } }
  } catch {
    return 'Invalid key or record at ' + uri
  }
}

export async function loadRepository(
  identity: Identity,
  signal: AbortSignal,
  only?: keyof typeof collections,
) {
  const saves: Save[] = []
  const warnings: string[] = []
  for (const [name, schema] of Object.entries(collections)) {
    if (only && name !== only) continue
    const collection = schema.$type
    const prefix = 'at://' + identity.did + '/' + collection + '/'

    const seen = new Set<string>()
    for await (const page of listPages(identity, collection, signal)) {
      for (const record of page) {
        const save = readRecord(record, name, collection, prefix, seen)
        if (typeof save === 'string') warnings.push(save)
        else {
          saves.push(save)
          seen.add(save.source.uri)
        }
      }
    }
  }
  return { saves, warnings }
}
