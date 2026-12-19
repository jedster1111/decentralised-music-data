import { getJson, isObject } from './http'
import type { Identity } from './identity'
import { collections, readSave, type Save } from './library'

export async function loadRepository(
  { did, pds }: Identity,
  signal: AbortSignal,
  only?: keyof typeof collections,
) {
  const saves: Save[] = []
  const warnings: string[] = []
  for (const [name, schema] of Object.entries(collections)) {
    if (only && name !== only) continue
    const collection = schema.$type
    const prefix = 'at://' + did + '/' + collection + '/'
    const url = new URL('/xrpc/com.atproto.repo.listRecords', pds)
    url.search = new URLSearchParams({ repo: did, collection, limit: '100' }).toString()
    const cursors = new Set<string>()
    const seen = new Set<string>()
    while (true) {
      const { records, cursor } = await getJson(url, 'Couldn’t read ' + collection, signal)
      if (!Array.isArray(records)) throw new Error('Missing records for ' + collection)
      for (const record of records) {
        if (
          !isObject(record) ||
          typeof record.uri !== 'string' ||
          !record.uri.startsWith(prefix) ||
          typeof record.cid !== 'string' ||
          !record.cid
        ) {
          warnings.push('Invalid record address or missing CID in ' + collection)
          continue
        }
        const { uri, cid } = record
        if (seen.has(uri)) {
          warnings.push('Repeated address ' + uri)
          continue
        }
        try {
          const save = readSave(name, uri.slice(prefix.length), record.value)
          saves.push({ ...save, source: { uri, cid } })
          seen.add(uri)
        } catch {
          warnings.push('Invalid key or record at ' + uri)
        }
      }
      if (cursor === undefined) break
      if (typeof cursor !== 'string' || !cursor || cursors.has(cursor)) {
        throw new Error('Invalid pagination cursor for ' + collection)
      }
      cursors.add(cursor)
      url.searchParams.set('cursor', cursor)
    }
  }
  return { saves, warnings }
}
