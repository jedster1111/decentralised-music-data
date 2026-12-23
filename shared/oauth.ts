export const metadataFile = 'client-metadata.json'

export function registerClient({
  name,
  hostedOrigin,
  localOrigin,
  scope,
}: {
  name: string
  hostedOrigin: string
  localOrigin: string
  scope: string
}) {
  const hostedMetadata = {
    client_id: hostedOrigin + '/' + metadataFile,
    client_name: name,
    client_uri: hostedOrigin + '/',
    redirect_uris: [hostedOrigin + '/'],
    application_type: 'web',
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none',
    dpop_bound_access_tokens: true,
    scope,
  }

  function clientIdFor(origin: string) {
    if (origin === hostedOrigin) return hostedMetadata.client_id
    if (origin !== localOrigin) throw new Error('Unsupported sign-in origin')
    return 'http://localhost?' + new URLSearchParams({ redirect_uri: origin + '/', scope })
  }

  return { hostedMetadata, clientIdFor }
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
