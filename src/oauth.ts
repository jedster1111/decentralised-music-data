export async function createClient(onSessionDeleted: (did: string) => void) {
  const { BrowserOAuthClient } = await import('@atproto/oauth-client-browser')
  const params = new URLSearchParams({ redirect_uri: 'http://127.0.0.1:5173/', scope: 'atproto' })
  return BrowserOAuthClient.load({
    clientId: 'http://localhost?' + params,
    handleResolver: 'https://public.api.bsky.app',
    onSessionDeleted,
  })
}
