import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { createServer } from '../dist/server.js'

const handle = 'music-data-test.bsky.social'
const did = 'did:plc:jjo5byrotxycqwottwh2tlfd'
const origin = 'https://sample.bsky.network'
const pds = { id: '#atproto_pds', type: 'AtprotoPersonalDataServer', serviceEndpoint: origin }
const doc = { id: did, alsoKnownAs: [`at://${handle}`], service: [pds] }

function example(kind, key) {
  const path = new URL(`../../examples/library/${kind}/${key}.json`, import.meta.url)
  const value = JSON.parse(readFileSync(path, 'utf8'))
  return { uri: `at://${did}/${value.$type}/${key}`, value }
}

const radiohead = example('artist', '3jzfcijpj2z2a')
const rainbows = example('release', '3jzfcijpj2z2b')
const pier = example('track', '3jzfcijpj2z2c')
const rhapsody = example('track', '3jzfcijpj2z2d')
const artist = radiohead.value.$type
const release = rainbows.value.$type
const track = pier.value.$type

async function offlineClient(
  t,
  { identity = { did }, document = doc, list = () => ({ records: [] }) } = {},
) {
  const calls = []
  const server = createServer(async (url, options) => {
    calls.push({ url: new URL(url), options })
    if (
      url.href ===
      `https://public.api.bsky.app/xrpc/com.atproto.identity.resolveHandle?handle=${handle}`
    ) {
      return Response.json(identity)
    }
    if (url.href === `https://plc.directory/${did}`) return Response.json(document)
    assert.equal(url.origin, origin)
    assert.equal(url.pathname, '/xrpc/com.atproto.repo.listRecords')
    assert.equal(url.searchParams.get('repo'), did)
    const page = list(url.searchParams.get('collection'), url.searchParams.get('cursor'))
    return page instanceof Response ? page : Response.json(page)
  })

  const client = new Client({ name: 'offline', version: '1' })
  const [left, right] = InMemoryTransport.createLinkedPair()
  await server.connect(left)
  await client.connect(right)
  t.after(() => client.close())
  return {
    calls,
    tools: async () => (await client.listTools()).tools,
    call: (args = { handle }) => client.callTool({ name: 'get_library', arguments: args }),
  }
}

test('discover one read-only tool and read the four public examples over two track pages', async (t) => {
  const api = await offlineClient(t, {
    list(collection, cursor) {
      if (collection === artist) return { records: [radiohead] }
      if (collection === release) return { records: [rainbows] }
      if (collection === track && cursor === null) return { records: [pier], cursor: 'next + /' }
      if (collection === track && cursor === 'next + /') return { records: [rhapsody] }
      assert.fail('Unexpected collection or cursor')
    },
  })
  const tools = await api.tools()
  assert.deepEqual(
    tools.map((tool) => tool.name),
    ['get_library'],
  )
  assert.equal(tools[0].annotations.readOnlyHint, true)
  assert.equal(tools[0].inputSchema.properties.handle.const, handle)
  assert.equal(api.calls.length, 0)

  const { structuredContent: library, content } = await api.call()
  assert.deepEqual(library, {
    handle,
    did,
    complete: true,
    issues: [],
    artists: [radiohead],
    releases: [rainbows],
    tracks: [pier, rhapsody],
  })
  assert.deepEqual(JSON.parse(content[0].text), library)
  assert.deepEqual(
    library.artists.map(({ value }) => value.name),
    ['Radiohead'],
  )
  assert.deepEqual(
    library.tracks.map(({ value }) => value.artistCredits[0].name),
    ['The Tide Tables', 'Queen'],
  )
  assert.equal('catalogueIds' in library.tracks[0].value, false)
  assert.equal(api.calls.length, 6)
  for (const { options } of api.calls) {
    assert.equal(options.redirect, 'error')
    assert.equal(options.method ?? 'GET', 'GET')
    assert.ok(options.signal instanceof AbortSignal)
  }
})

test('a complete empty library, fully qualified PDS id and first valid handle alias', async (t) => {
  const api = await offlineClient(t, {
    document: {
      ...doc,
      alsoKnownAs: ['https://example.com', 'at://bad/', ...doc.alsoKnownAs, 'at://other.test'],
      service: [{ ...pds, id: `${did}#atproto_pds` }],
    },
  })
  assert.deepEqual((await api.call()).structuredContent, {
    handle,
    did,
    complete: true,
    issues: [],
    artists: [],
    releases: [],
    tracks: [],
  })
  assert.deepEqual(
    api.calls
      .slice(2)
      .map(({ url }) => url.searchParams.get('collection'))
      .sort(),
    [artist, release, track],
  )
})

test('a failed later page retains prior saves and other collections', async (t) => {
  const api = await offlineClient(t, {
    list(collection, cursor) {
      if (collection === artist) return { records: [radiohead] }
      if (collection === release) return { records: [] }
      if (!cursor) return { records: [pier], cursor: 'next' }
      return new Response(null, { status: 503 })
    },
  })
  const { structuredContent } = await api.call()
  assert.deepEqual(structuredContent, {
    handle,
    did,
    complete: false,
    issues: [{ collection: track, message: 'HTTP 503' }],
    artists: [radiohead],
    releases: [],
    tracks: [pier],
  })
})

test('malformed saves and pages cannot look like a complete read', async (t) => {
  const api = await offlineClient(t, {
    list(collection) {
      if (collection === artist) return { records: [null, radiohead] }
      if (collection === release) return { records: null }
      return { records: [{ ...pier, value: { ...pier.value, title: '   ' } }, rhapsody] }
    },
  })
  const { structuredContent: library } = await api.call()
  assert.equal(library.complete, false)
  assert.deepEqual(library.artists, [radiohead])
  assert.deepEqual(library.tracks, [rhapsody])
  assert.deepEqual(
    library.issues.map((issue) => issue.collection),
    [artist, release, track],
  )
})

test('repeated or invalid cursors stop paging and preserve readable records', async (t) => {
  const api = await offlineClient(t, {
    list(collection, cursor) {
      if (collection === release) return { records: [rainbows], cursor: 7 }
      if (collection === track) return { records: [cursor ? rhapsody : pier], cursor: 'same' }
      return { records: [] }
    },
  })
  const { structuredContent: library } = await api.call()
  assert.equal(library.complete, false)
  assert.deepEqual(library.releases, [rainbows])
  assert.deepEqual(library.tracks, [pier, rhapsody])
  assert.deepEqual(
    library.issues.map((issue) => issue.collection),
    [release, track],
  )
  assert.equal(api.calls.length, 6)
})

test('keep distinct saves of one recording but flag the same URI twice', async (t) => {
  const second = { ...rhapsody, uri: pier.uri }
  const api = await offlineClient(t, {
    list: (collection) => ({ records: collection === track ? [rhapsody, second, rhapsody] : [] }),
  })
  const { structuredContent: library } = await api.call()
  assert.equal(library.complete, false)
  assert.deepEqual(library.tracks, [rhapsody, second])
  assert.equal(library.issues[0].collection, track)
})

test('stop endless pagination and report the collection limit', async (t) => {
  let count = 0
  const api = await offlineClient(t, {
    list: (collection) =>
      collection === track ? { records: [], cursor: String(++count) } : { records: [] },
  })
  const { structuredContent: library } = await api.call()
  assert.equal(library.complete, false)
  assert.deepEqual(library.issues, [{ collection: track, message: 'Page limit reached' }])
  assert.equal(count, 10)
})

test('other handles and extra arguments are rejected before network access', async (t) => {
  const api = await offlineClient(t)
  for (const args of [{}, { handle: 'other.test' }, { handle, endpoint: 'https://other.test' }]) {
    assert.equal((await api.call(args)).isError, true)
  }
  assert.equal(api.calls.length, 0)
})

test('unverified identity and unsupported PDS endpoints fail before reading any collection', async (t) => {
  const wrongDid = 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa'
  for (const fixture of [
    { identity: { did: wrongDid } },
    { document: { ...doc, id: wrongDid } },
    { document: { ...doc, alsoKnownAs: ['at://other.test', ...doc.alsoKnownAs] } },
    { document: { ...doc, service: [] } },
    ...[
      'http://sample.bsky.network',
      'https://bsky.network.other.test',
      'https://localhost',
      origin + '/path',
    ].map((serviceEndpoint) => ({ document: { ...doc, service: [{ ...pds, serviceEndpoint }] } })),
  ]) {
    const api = await offlineClient(t, fixture)
    const result = await api.call()
    assert.equal(result.isError, true)
    assert.equal(result.structuredContent, undefined)
    assert.equal(api.calls.length, fixture.identity ? 1 : 2)
  }
})
