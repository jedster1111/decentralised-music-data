import { collections, type ManagedCollection } from '../library/library.ts'

export function scopesFor(kind: ManagedCollection) {
  const prefix = 'repo:' + collections[kind].$type + '?action='
  return { create: prefix + 'create', remove: prefix + 'delete' }
}
export const updateScope = 'repo:' + collections.track.$type + '?action=update'
export function permissionsFor(scope: string | undefined, kind: ManagedCollection) {
  const grants = new Set(scope?.split(' '))
  const { create, remove } = scopesFor(kind)
  return {
    create: grants.has(create),
    remove: grants.has(remove),
    update: kind === 'track' && grants.has(updateScope),
  }
}

const track = scopesFor('track')
const artist = scopesFor('artist')
const release = scopesFor('release')
export const requestedScope = [
  'atproto',
  track.create,
  updateScope,
  track.remove,
  release.create,
  release.remove,
  artist.create,
  artist.remove,
].join(' ')

const hostedOrigin = 'https://music.jedthompson.co.uk'
export const metadataFile = 'client-metadata.json'
export const hostedMetadata = {
  client_id: hostedOrigin + '/' + metadataFile,
  client_name: 'Decentralised Music Data',
  client_uri: hostedOrigin + '/',
  redirect_uris: [hostedOrigin + '/'],
  application_type: 'web',
  grant_types: ['authorization_code', 'refresh_token'],
  response_types: ['code'],
  token_endpoint_auth_method: 'none',
  dpop_bound_access_tokens: true,
  scope: requestedScope,
}

export function clientIdFor(origin: string) {
  if (origin === hostedOrigin) return hostedMetadata.client_id
  if (origin !== 'http://127.0.0.1:5173' && origin !== 'http://127.0.0.1:5178')
    throw new Error('Unsupported sign-in origin')
  return loopbackClientId(origin, requestedScope)
}

export function loopbackClientId(origin: string, scope: string) {
  return 'http://localhost?' + new URLSearchParams({ redirect_uri: origin + '/', scope })
}

export async function createClient(
  onSessionDeleted: (did: string) => void,
  clientId = clientIdFor(window.location.origin),
) {
  const { BrowserOAuthClient } = await import('@atproto/oauth-client-browser')
  return BrowserOAuthClient.load({
    clientId,
    handleResolver: 'https://public.api.bsky.app',
    onSessionDeleted,
  })
}
