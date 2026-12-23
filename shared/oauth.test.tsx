// @vitest-environment jsdom
/// <reference types="vitest/jsdom" />
import { BrowserOAuthClient, oauthClientMetadataSchema } from '@atproto/oauth-client-browser'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { App as Artist } from '../apps/artist/App'
import * as artist from '../apps/artist/oauth'
import { App as Player } from '../apps/player/App'
import * as player from '../apps/player/session/oauth'
import { testAccount } from '../apps/player/session/testAccount'
import { publisher } from './catalogue'

vi.mock('./useCatalogue', () => ({
  useCatalogue: () => ({ data: { recordings: [], singles: [] } }),
}))
vi.mock('../apps/player/reader/pdsLibraryReader', () => ({
  pdsLibraryReader: {
    loadLibrary: async (did: string) => ({ identity: { did }, saves: [], warnings: [] }),
  },
}))

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const artistOrigin = 'https://artist.jedthompson.co.uk'
const playerOrigin = 'https://music.jedthompson.co.uk'

test('Artist metadata matches its own origin, callback and grants', () => {
  const clientId = artist.clientIdFor(artistOrigin)
  expect(clientId).toBe(artistOrigin + '/client-metadata.json')
  expect(oauthClientMetadataSchema.parse(artist.hostedMetadata)).toMatchObject({
    client_id: clientId,
    redirect_uris: [artistOrigin + '/'],
    scope: artist.artistScope,
    token_endpoint_auth_method: 'none',
    dpop_bound_access_tokens: true,
  })
})

test('neither app signs in on a preview or the other app’s origin', () => {
  for (const origin of [playerOrigin, 'http://127.0.0.1:5174', artistOrigin + '.example']) {
    expect(() => artist.clientIdFor(origin)).toThrow('Unsupported sign-in origin')
  }
  for (const origin of [artistOrigin, 'http://127.0.0.1:5180', playerOrigin + '.example']) {
    expect(() => player.clientIdFor(origin)).toThrow('Unsupported sign-in origin')
  }
})

test('malformed metadata keeps Artist signed out and the public catalogue available', async () => {
  jsdom.reconfigure({ url: artistOrigin + '/' })
  vi.stubGlobal('fetch', async () =>
    Response.json({ ...artist.hostedMetadata, redirect_uris: [42] }),
  )
  render(<Artist />)
  await screen.findByText('Sign-in was cancelled or the session couldn’t be opened.')
  expect(screen.getByText('Sign in as publisher').hasAttribute('disabled')).toBe(true)
  screen.getByText('No published tracks yet.')
})

// Exercise the SDK's fragment handling and restoration, replacing token exchange and IndexedDB.
function callbackClient(clientMetadata: typeof artist.hostedMetadata, sub: string, scope: string) {
  const session = { sub, getTokenInfo: async () => ({ scope }) }
  const client = Object.assign(Object.create(BrowserOAuthClient.prototype), {
    clientMetadata,
    responseMode: 'fragment',
    callback: vi.fn(async () => ({ session, state: null })),
    restore: vi.fn(async () => session),
    revoke: vi.fn(),
    dispose: vi.fn(),
  })
  const load = vi.spyOn(BrowserOAuthClient, 'load').mockResolvedValue(client)
  return { client, load }
}

test.each([
  { App: Artist, origin: artistOrigin, oauth: artist, did: publisher.did },
  { App: Player, origin: playerOrigin, oauth: player, did: testAccount.did },
])('hosted return, reload and sign-out on $origin', async ({ App, origin, oauth, did }) => {
  vi.stubEnv('DEV', false)
  vi.stubEnv('MODE', 'cluster')
  jsdom.reconfigure({ url: origin + '/#state=sample&code=sample' })
  const { client, load } = callbackClient(oauth.hostedMetadata, did, oauth.hostedMetadata.scope)
  const first = render(<App />)
  await screen.findByText('Sign out')
  expect(load).toHaveBeenCalledWith(
    expect.objectContaining({ clientId: oauth.hostedMetadata.client_id }),
  )
  expect(client.callback).toHaveBeenCalledWith(expect.anything(), { redirect_uri: origin + '/' })
  expect(location.href).toBe(origin + '/')
  first.unmount()

  render(<App />)
  const signOut = await screen.findByText('Sign out')
  expect(client.callback).toHaveBeenCalledTimes(1)
  expect(client.restore).toHaveBeenCalledWith(did, undefined)
  if (App === Player) await checkClusterSearch()
  fireEvent.click(signOut)
  await screen.findByText(/^Sign in (as publisher|with test account)$/)
  expect(client.revoke).toHaveBeenCalledWith(did)
})

async function checkClusterSearch() {
  const search = vi.fn().mockResolvedValue(Response.json({ artists: [] }))
  vi.stubGlobal('fetch', search)
  fireEvent.click(screen.getByText('Artist catalogue'))
  const input = await screen.findByLabelText('ATProto artist name')
  fireEvent.change(input, { target: { value: 'tide' } })
  fireEvent.click(screen.getByText('Search Catalogue'))
  await screen.findByText(/No artists found/)
  expect(String(search.mock.calls[0][0])).toBe('https://catalogue.jedthompson.co.uk/artists?q=tide')
}

test('Artist revokes a listener callback even with the requested grants', async () => {
  jsdom.reconfigure({ url: artistOrigin + '/#state=sample&code=sample' })
  const { client } = callbackClient(artist.hostedMetadata, testAccount.did, artist.artistScope)
  render(<Artist />)
  await screen.findByText('Only the dedicated test account can sign in.')
  expect(client.revoke).toHaveBeenCalledWith(testAccount.did)
  expect(screen.queryByText('Sign out')).toBeNull()
})

test('listener grants never allow the publisher to edit the catalogue', async () => {
  jsdom.reconfigure({ url: artistOrigin + '/#state=sample&code=sample' })
  callbackClient(artist.hostedMetadata, publisher.did, player.requestedScope)
  render(<Artist />)
  await screen.findByText(/grant missing profile or recording permissions/)
  expect(screen.queryByLabelText('Public artist name')).toBeNull()
  expect(screen.queryByText('Publish a new single')).toBeNull()
})
