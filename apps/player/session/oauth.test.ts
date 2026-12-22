import {
  atprotoLoopbackClientMetadata,
  oauthClientMetadataSchema,
} from '@atproto/oauth-client-browser'
import { expect, test } from 'vitest'
import { clientIdFor, hostedMetadata, requestedScope } from './oauth'

test('hosted sign-in uses public metadata and returns to the app', () => {
  const origin = 'https://music.jedthompson.co.uk'
  const clientId = clientIdFor(origin)
  expect(clientId).toBe(origin + '/client-metadata.json')
  expect(oauthClientMetadataSchema.parse(hostedMetadata)).toMatchObject({
    client_id: clientId,
    redirect_uris: [origin + '/'],
    scope: requestedScope,
    token_endpoint_auth_method: 'none',
    dpop_bound_access_tokens: true,
  })
})

test('local sign-in keeps the loopback redirect and the same permissions', () => {
  const clientId = clientIdFor('http://127.0.0.1:5174')
  expect(atprotoLoopbackClientMetadata(clientId)).toMatchObject({
    redirect_uris: ['http://127.0.0.1:5174/'],
    scope: requestedScope,
  })
})

test('a preview origin cannot start sign-in with another site’s redirect', () => {
  expect(() => clientIdFor('https://preview.example.com')).toThrow('Unsupported sign-in origin')
})
