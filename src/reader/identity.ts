import { isValidHandle, isValidTld } from '@atproto/syntax'
import { getJson, isObject } from '../http'

export type Identity = { did: string; handle?: string; pds: string }

function documentUrl(did: string) {
  if (/^did:plc:[a-z2-7]{24}$/.test(did)) return new URL('https://plc.directory/' + did)
  const host = did.slice('did:web:'.length)
  if (did.startsWith('did:web:') && isValidHandle(host) && isValidTld(host.toLowerCase())) {
    return new URL('https://' + host + '/.well-known/did.json')
  }
  throw new Error('Expected a did:plc or domain-based did:web identifier.')
}

async function resolveAccount(input: string, signal: AbortSignal) {
  if (input.startsWith('did:')) return { did: input }
  const handle = input.replace(/^@/, '').toLowerCase()
  if (!isValidHandle(handle) || !isValidTld(handle)) throw new Error('Enter a valid handle or DID.')
  const url = new URL('https://public.api.bsky.app/xrpc/com.atproto.identity.resolveHandle')
  url.searchParams.set('handle', handle)
  const result = await getJson(url, 'Couldn’t resolve ' + handle, signal)
  if (typeof result.did !== 'string') throw new Error('Missing DID for ' + handle)

  return { did: result.did, handle }
}

function verifyHandle(aliases: unknown, handle: string) {
  const claim =
    Array.isArray(aliases) &&
    aliases.find(
      (alias) =>
        typeof alias === 'string' && alias.startsWith('at://') && isValidHandle(alias.slice(5)),
    )
  if (!claim || claim.toLowerCase() !== 'at://' + handle) {
    throw new Error('The DID document does not confirm ' + handle + '.')
  }
}

function pdsOrigin(services: unknown, did: string) {
  const service =
    Array.isArray(services) &&
    services.find(
      (item) =>
        isObject(item) &&
        item.type === 'AtprotoPersonalDataServer' &&
        (item.id === '#atproto_pds' || item.id === did + '#atproto_pds'),
    )
  const endpoint = service?.serviceEndpoint
  if (typeof endpoint !== 'string' || !URL.canParse(endpoint))
    throw new Error('Missing PDS address.')
  const url = new URL(endpoint)
  if (url.protocol !== 'https:' || url.href !== url.origin + '/')
    throw new Error('Invalid PDS address.')

  return url.origin
}

export async function resolveIdentity(input: string, signal: AbortSignal): Promise<Identity> {
  const { did, handle } = await resolveAccount(input.trim(), signal)
  const doc = await getJson(documentUrl(did), 'Couldn’t load DID document for ' + did, signal)
  if (doc.id !== did) throw new Error('The DID document belongs to a different account.')

  if (handle) verifyHandle(doc.alsoKnownAs, handle)
  return { did, handle, pds: pdsOrigin(doc.service, did) }
}
