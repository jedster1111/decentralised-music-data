import { listPages } from '../../../shared/listPages'
import { isObject } from '../../../shared/http'
import type { Identity } from '../../../shared/identity'
import { collections, readRepositorySave, type Save } from '../library/library'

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
    !record.cid.trim()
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
  mode: 'strict' | 'browse' = 'strict',
) {
  const saves: Save[] = []
  const warnings: string[] = []
  for (const [name, schema] of Object.entries(collections)) {
    if (only && name !== only) continue
    const collection = schema.$type
    const prefix = 'at://' + identity.did + '/' + collection + '/'

    const seen = new Set<string>()
    try {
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
    } catch (error) {
      signal.throwIfAborted()
      if (mode === 'strict') throw error
      warnings.push('Couldn’t finish reading ' + collection + '. Refresh to retry.')
    }
  }
  return { saves, warnings }
}
