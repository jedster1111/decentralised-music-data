import { isValidHandle, isValidTid } from '@atproto/syntax'
import { readable, schemas, type Save, type Item } from './records'

export const handle = 'music-data-test.bsky.social'
const did = 'did:plc:jjo5byrotxycqwottwh2tlfd'

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function request(url: URL) {
  const response = await fetch(url, {
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error('Request failed')
  const data: unknown = await response.json()
  if (!object(data)) throw new Error('Invalid response')
  return data
}

async function resolvePds() {
  const lookup = new URL('https://public.api.bsky.app/xrpc/com.atproto.identity.resolveHandle')
  lookup.searchParams.set('handle', handle)
  if ((await request(lookup)).did !== did) throw new Error('Unexpected listener')
  const doc = await request(new URL('https://plc.directory/' + did))
  const primary =
    Array.isArray(doc.alsoKnownAs) &&
    doc.alsoKnownAs.find(
      (alias) =>
        typeof alias === 'string' && alias.startsWith('at://') && isValidHandle(alias.slice(5)),
    )
  if (doc.id !== did || !primary || primary.toLowerCase() !== 'at://' + handle)
    throw new Error('Unconfirmed listener')
  return serviceOrigin(doc.service)
}

function serviceOrigin(services: unknown) {
  const service =
    Array.isArray(services) &&
    services.find(
      (item) =>
        object(item) &&
        (item.id === '#atproto_pds' || item.id === did + '#atproto_pds') &&
        item.type === 'AtprotoPersonalDataServer',
    )
  const endpoint = service?.serviceEndpoint
  if (
    typeof endpoint !== 'string' ||
    !/^https:\/\/(?:[a-z0-9-]+\.)+bsky\.network\/?$/i.test(endpoint)
  )
    throw new Error('Unexpected PDS')
  return new URL(endpoint).origin
}

type Schema<T extends Item> = { $type: T['$type']; $matches(value: unknown): value is T }
export type Collection<T extends Item = Item> = {
  saves: Save<T>[]
  skipped: number
  interrupted: boolean
}

function parseSave<T extends Item>(record: unknown, schema: Schema<T>): Save<T> | undefined {
  if (!object(record)) return
  const { uri, value, cid } = record
  const prefix = 'at://' + did + '/' + schema.$type + '/'
  if (typeof uri !== 'string' || !uri.startsWith(prefix) || !isValidTid(uri.slice(prefix.length)))
    return
  if (typeof cid !== 'string' || !cid.trim() || !schema.$matches(value) || !readable(value)) return
  return { uri, value }
}

async function* pages(origin: string, collection: string) {
  const url = new URL('/xrpc/com.atproto.repo.listRecords', origin)
  url.search = new URLSearchParams({ repo: did, collection, limit: '100' }).toString()
  const seen = new Set<string>()
  while (seen.size < 10) {
    const { records, cursor } = await request(new URL(url))
    if (!Array.isArray(records)) throw new Error('Missing records')
    yield records
    if (cursor === undefined) return
    if (typeof cursor !== 'string' || !cursor.trim() || seen.has(cursor))
      throw new Error('Invalid cursor')
    seen.add(cursor)
    url.searchParams.set('cursor', cursor)
  }
  throw new Error('Too many pages')
}

async function read<T extends Item>(origin: string, schema: Schema<T>): Promise<Collection<T>> {
  const saves = new Map<string, Save<T>>()
  let skipped = 0
  let interrupted = false
  try {
    for await (const page of pages(origin, schema.$type)) {
      for (const record of page) {
        const save = parseSave(record, schema)
        if (save && !saves.has(save.uri)) saves.set(save.uri, save)
        else skipped++
      }
    }
  } catch {
    interrupted = true
  }
  return { saves: [...saves.values()], skipped, interrupted }
}

export function acceptsHandle(input: string) {
  return input.trim().replace(/^@/, '').toLowerCase() === handle
}

export async function loadLibrary(input: string) {
  if (!acceptsHandle(input)) throw new Error('Use the dedicated public test handle.')
  const origin = await resolvePds()
  const [Tracks, Releases, Artists] = await Promise.all([
    read(origin, schemas.Tracks),
    read(origin, schemas.Releases),
    read(origin, schemas.Artists),
  ])
  return { Tracks, Releases, Artists }
}
export type Library = Awaited<ReturnType<typeof loadLibrary>>
