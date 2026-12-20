import { collections } from '../library/library'

export const trackScope = 'repo:' + collections.track.$type + '?action=create'
export const updateScope = 'repo:' + collections.track.$type + '?action=update'
export const deleteScope = 'repo:' + collections.track.$type + '?action=delete'
export const requestedScope = ['atproto', trackScope, updateScope, deleteScope].join(' ')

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
