import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import { createJourney } from './journey.js'
import { freshMediaUrl, resolveSource, savedRecording } from './public/catalogue.js'

const track = 'uk.co.jedthompson.music.library.track'
const listener = 'at://did:web:listener.example/' + track + '/'
const library = '/api/library'
const simulation = '/api/simulation'
const a = 'at://did:web:tidetables.example/example.music.recording/A'
const record = {
  uri: listener + '3jzfcijpj2z2a',
  value: {
    $type: track,
    title: 'North Pier',
    artistCredits: [{ name: 'The Tide Tables' }],
    catalogueIds: [a],
    release: { title: 'Low Water' },
    savedAt: '2026-12-01T10:30:00.000Z',
  },
}

async function journey(t) {
  const server = createJourney()
  t.after(() => server.close())
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port
  function request(path, options) {
    const url = new URL(path, base)
    assert.equal(url.origin, base)
    return fetch(url, { ...options, redirect: 'error' })
  }
  async function get(path) {
    const response = await request(path)
    assert.equal(response.status, 200)
    return response.json()
  }
  async function post(path, body, status = 204) {
    const response = await request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    assert.equal(response.status, status)
  }
  return { request, get, post }
}

test('the listener repository starts empty, rejects invalid and duplicate writes and accepts B separately', async (t) => {
  const { request, get, post } = await journey(t)
  assert.equal((await request('/api/save')).status, 404)
  const releases = await get('/api/releases')
  await post(library, { ...record, uri: a }, 400)
  await post(library, { ...record, value: { ...record.value, catalogueIds: [] } }, 400)
  assert.deepEqual(await get(library), [])
  await post(library, record, 201)
  const next = listener + '3jzfcijpj2z2b'
  await post(
    library,
    { uri: next, value: { ...record.value, release: { title: releases[1].title } } },
    409,
  )
  assert.deepEqual(await get(library), [record])
  const remaster = {
    uri: next,
    value: {
      ...record.value,
      title: 'North Pier (2030 Remaster)',
      catalogueIds: [releases[2].tracks[2]],
      release: { title: releases[2].title },
    },
  }
  await post(library, { ...remaster, uri: record.uri }, 409)
  await post(library, remaster, 201)
  assert.deepEqual(await get(library), [record, remaster])
})

test('one save survives distributor retirement, an independent catalogue outage and withdrawal until reset', async (t) => {
  const { request, get, post } = await journey(t)
  const releases = await get('/api/releases')
  await post(library, record, 201)
  const [saved] = await get(library)
  const path = '/api/recording?uri=' + encodeURIComponent(savedRecording(saved.value))
  const original = await get(path)
  const harbour = freshMediaUrl(resolveSource(original.value))
  const studio = Buffer.from(await (await request(harbour)).arrayBuffer())
  assert.equal(studio.toString('ascii', 0, 4), 'RIFF')

  await post(simulation, { scenario: 'replacement' })
  assert.equal((await request(harbour)).status, 410)
  const replacement = await get(path)
  assert.deepEqual(replacement.value, {
    ...original.value,
    sources: [{ provider: 'beacon.example', trackId: '209' }],
  })
  const beacon = resolveSource(replacement.value)
  const play = freshMediaUrl(beacon)
  assert.deepEqual(Buffer.from(await (await request(play)).arrayBuffer()), studio)
  assert.deepEqual(await get('/api/releases'), releases)
  assert.deepEqual(await get(library), [record])

  await post(simulation, { outage: true })
  assert.equal((await request(path)).status, 503)
  assert.equal((await request('/api/releases')).status, 503)
  assert.deepEqual(await get(library), [record])
  const retry = freshMediaUrl(beacon)
  assert.notEqual(retry, play)
  assert.equal((await request(retry)).status, 200)
  await post(simulation, { outage: false })
  assert.deepEqual(await get(path), replacement)
  await post(simulation, { scenario: 'withdrawn' })
  assert.equal(resolveSource((await get(path)).value).kind, 'empty')
  assert.equal((await request(play)).status, 410)
  assert.deepEqual(await get(library), [record])
  await post('/api/reset', {})
  assert.deepEqual(await get(library), [])
  assert.deepEqual(await get(path), original)
})
