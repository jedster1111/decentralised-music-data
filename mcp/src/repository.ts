import { isValidHandle } from '@atproto/syntax'
import { z } from 'zod'

export const testHandle = 'music-data-test.bsky.social'
const expectedDid = 'did:plc:jjo5byrotxycqwottwh2tlfd'
const identity = z.object({ did: z.literal(expectedDid) })
const document = z.object({
  id: z.literal(expectedDid),
  alsoKnownAs: z.array(z.string()),
  service: z.array(z.object({ id: z.string(), type: z.string(), serviceEndpoint: z.unknown() })),
})

export type ReadJson = (url: URL) => Promise<unknown>
export type Repository = { did: string; origin: string }
export class RepositoryError extends Error {}

export function publicReader(request: typeof fetch, signal: AbortSignal): ReadJson {
  const deadline = AbortSignal.timeout(20_000)
  return async (url) => {
    const response = await request(url, {
      redirect: 'error',
      signal: AbortSignal.any([signal, deadline, AbortSignal.timeout(5_000)]),
    })
    if (!response.ok) throw new RepositoryError(`HTTP ${response.status}`)
    return response.json()
  }
}

function trustedPds(endpoint: unknown) {
  if (typeof endpoint !== 'string') return
  const url = new URL(endpoint)
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.bsky.network') || url.port) return
  if (endpoint === url.origin || endpoint === url.origin + '/') return url.origin
}

export async function resolveRepository(handle: typeof testHandle, read: ReadJson) {
  const resolver = new URL('https://public.api.bsky.app/xrpc/com.atproto.identity.resolveHandle')
  resolver.searchParams.set('handle', handle)
  const { did } = identity.parse(await read(resolver))
  const doc = document.parse(await read(new URL(`https://plc.directory/${did}`)))
  const alias = doc.alsoKnownAs.find(
    (uri) => uri.startsWith('at://') && isValidHandle(uri.slice(5)),
  )
  if (alias?.toLowerCase() !== `at://${handle}`) throw new Error('Handle mismatch')

  const service = doc.service.find(
    ({ id, type }) =>
      (id === '#atproto_pds' || id === `${did}#atproto_pds`) &&
      type === 'AtprotoPersonalDataServer',
  )
  const origin = trustedPds(service?.serviceEndpoint)
  if (!origin) throw new Error('Unsupported PDS')
  return { did, origin }
}

const page = z.object({ records: z.array(z.unknown()), cursor: z.unknown().optional() })
const maxPages = 10

export async function* pages(repo: Repository, collection: string, read: ReadJson) {
  const url = new URL('/xrpc/com.atproto.repo.listRecords', repo.origin)
  url.searchParams.set('repo', repo.did)
  url.searchParams.set('collection', collection)
  url.searchParams.set('limit', '100')

  const cursors = new Set<string>()
  while (cursors.size < maxPages) {
    const { records, cursor } = page.parse(await read(url))
    yield records
    if (cursor === undefined) return
    if (typeof cursor !== 'string' || !cursor || cursors.has(cursor)) {
      throw new RepositoryError('Invalid or repeated cursor')
    }
    cursors.add(cursor)
    url.searchParams.set('cursor', cursor)
  }
  throw new RepositoryError('Page limit reached')
}
