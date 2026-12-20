import { collections, type ManagedCollection } from '../library/library'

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

export async function createClient(onSessionDeleted: (did: string) => void) {
  const { BrowserOAuthClient } = await import('@atproto/oauth-client-browser')
  const params = new URLSearchParams({
    redirect_uri: 'http://127.0.0.1:5173/',
    scope: requestedScope,
  })
  return BrowserOAuthClient.load({
    clientId: 'http://localhost?' + params,
    handleResolver: 'https://public.api.bsky.app',
    onSessionDeleted,
  })
}
