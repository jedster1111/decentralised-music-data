export function loopbackClientId(origin: string, scope: string) {
  return 'http://localhost?' + new URLSearchParams({ redirect_uri: origin + '/', scope })
}

export async function createClient(
  onSessionDeleted: (did: string) => void,
  clientIdFor: (origin: string) => string,
) {
  const { BrowserOAuthClient } = await import('@atproto/oauth-client-browser')
  return BrowserOAuthClient.load({
    clientId: clientIdFor(window.location.origin),
    handleResolver: 'https://public.api.bsky.app',
    onSessionDeleted,
  })
}
