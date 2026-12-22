import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import unmatched from '../../examples/library/track/3jzfcijpj2z2c.json' with { type: 'json' }
import { createDemo } from './server.js'
import {
  credit,
  freshMediaUrl,
  readCatalogue,
  resolveSource,
  savedRecording,
} from './public/catalogue.js'

const prefix = 'at://did:web:tidetables.example/example.music.recording/'
const a = prefix + 'A'
const b = prefix + 'B'

async function demo(t) {
  const server = createDemo()
  t.after(() => server.close())
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port
  const request = (path, options) => fetch(base + path, options)
  async function get(path) {
    const response = await request(path)
    if (!response.ok) throw new Error(String(response.status))
    return response.json()
  }
  async function change(name) {
    const response = await request('/api/simulation', {
      method: 'POST',
      headers: { 'x-scenario': name },
    })
    assert.equal(response.status, 204)
  }
  const save = await get('/api/save')
  return { save, get, request, change, refresh: () => readCatalogue(save.value, get) }
}

test('only exact top-level recording URIs match, in either ID order', () => {
  const other = 'catalogue.example:id'
  assert.equal(savedRecording({ catalogueIds: [other, a] }), a)
  assert.equal(savedRecording({ catalogueIds: [a, other] }), a)
  const host = 'at://did:web:host.example/example.host.audio/3jzfcijpj2z2a'
  for (const catalogueIds of [
    a,
    [[a]],
    [host],
    [a + '/'],
    ['catalogue.example:' + a],
    [prefix + 'a'],
  ]) {
    const save = {
      catalogueIds,
      release: { catalogueIds: [a] },
      artistCredits: [{ catalogueIds: [a] }],
    }
    assert.equal(savedRecording(save), undefined)
  }
})

test('an identical title and credit do not match the existing example to any track', async (t) => {
  const { save, get } = await demo(t)
  assert.equal(unmatched.title, save.value.title)
  assert.equal(credit(unmatched), credit(save.value))
  const catalogue = await readCatalogue(unmatched, get)
  assert.equal(catalogue.saved, undefined)
  assert.equal(catalogue.recording, undefined)
  assert.ok(catalogue.releases.every(({ tracks }) => !tracks.some((track) => track.saved)))
})

test('the three running orders resolve by address and only two positions match the save', async (t) => {
  const { refresh } = await demo(t)
  const { releases, saved, recording } = await refresh()
  assert.equal(saved, a)
  assert.equal(recording.title, 'North Pier')
  assert.deepEqual(
    releases.map(({ tracks }) => tracks.map(({ uri }) => uri)),
    [
      [...'CDAEFGHIJK'].map((key) => prefix + key),
      [a],
      [...'CDBEFGHIJKLM'].map((key) => prefix + key),
    ],
  )
  const tracks = releases.flatMap((release) => release.tracks)
  assert.ok(tracks.every((track) => track.recording?.title))
  assert.deepEqual(
    tracks.filter((track) => track.saved).map((track) => track.uri),
    [a, a],
  )
  assert.equal(credit(releases[0].tracks[3].recording), 'The Tide Tables feat. Kai')
  assert.equal(releases[2].tracks[2].recording.title, 'North Pier (2030 Remaster)')
})

test('a mismatched response cannot substitute B for A', async (t) => {
  const { save, get } = await demo(t)
  const catalogue = await readCatalogue(save.value, (path) =>
    path.endsWith(encodeURIComponent(a))
      ? get('/api/recording?uri=' + encodeURIComponent(b))
      : get(path),
  )
  assert.equal(catalogue.recording, null)
  assert.equal(catalogue.releases[0].tracks[2].saved, true)
})

test('only known local providers and simple string track numbers yield a media path', () => {
  const valid = { provider: 'beacon.example', trackId: '351' }
  const invalid = [
    null,
    { provider: 'stream.example', trackId: '12345' },
    { provider: 'beacon.example', trackId: ['351'] },
    { provider: 'beacon.example', trackId: '../351' },
    { url: 'https://host.example/music.wav' },
  ]
  assert.equal(resolveSource({ sources: invalid }).kind, 'unsupported')
  assert.equal(resolveSource({ sources: [...invalid, valid] }).path, '/media/beacon/351.wav')
  assert.equal(resolveSource({}).kind, 'unknown')
})

test('retire the original URL, rediscover identical bytes, then withdraw without substituting B', async (t) => {
  const { change, request, refresh } = await demo(t)
  const before = await refresh()
  const original = resolveSource(before.recording)
  const first = await request(original.path)
  assert.equal(first.headers.get('cache-control'), 'no-store')
  assert.equal(first.headers.get('content-type'), 'audio/wav')
  const studio = Buffer.from(await first.arrayBuffer())
  assert.equal(studio.toString('ascii', 0, 4), 'RIFF')

  await change('replacement')
  assert.equal((await request(original.path)).status, 410)
  const after = await refresh()
  assert.deepEqual(after.recording, { ...before.recording, sources: after.recording.sources })
  const replacement = resolveSource(after.recording)
  assert.notEqual(replacement.path, original.path)
  assert.ok(studio.equals(Buffer.from(await (await request(replacement.path)).arrayBuffer())))

  await change('withdrawn')
  const withdrawn = await refresh()
  assert.equal((await request(replacement.path)).status, 410)
  assert.equal(resolveSource(withdrawn.recording).kind, 'empty')
  const remaster = withdrawn.releases[2].tracks[2]
  assert.equal(remaster.saved, false)
  const audio = await request(resolveSource(remaster.recording).path)
  assert.equal(audio.status, 200)
  assert.ok(!studio.equals(Buffer.from(await audio.arrayBuffer())))
})

test('a new play reaches the distributor even after the same listing played successfully', async (t) => {
  const { change, request, refresh } = await demo(t)
  await change('replacement')
  const clip = resolveSource((await refresh()).recording)
  const first = freshMediaUrl(clip)
  assert.equal((await request(first, { headers: { Range: 'bytes=0-3' } })).status, 206)

  await change('failure')
  const listed = resolveSource((await refresh()).recording)
  assert.deepEqual(listed, clip)
  const next = freshMediaUrl(listed)
  assert.notEqual(next, first)
  assert.equal((await request(next)).status, 503)
})

test('failed read, unsupported provider and failed playback stay distinct and recover', async (t) => {
  const { change, request, refresh } = await demo(t)
  await change('unreachable')
  const offline = await refresh()
  assert.equal(resolveSource(offline.recording).kind, 'unknown')
  assert.equal(offline.releases[0].tracks[2].saved, true)
  assert.equal(offline.releases[2].tracks[2].saved, false)
  await change('unsupported')
  assert.equal(resolveSource((await refresh()).recording).kind, 'unsupported')
  await change('failure')
  const failed = resolveSource((await refresh()).recording)
  assert.equal(failed.kind, 'listed')
  assert.equal((await request(freshMediaUrl(failed))).status, 503)
  await change('replacement')
  const clip = resolveSource((await refresh()).recording)
  assert.equal(clip.path, failed.path)
  const audio = await request(freshMediaUrl(clip), { headers: { Range: 'bytes=0-3' } })
  assert.equal(audio.status, 206)
  assert.equal(await audio.text(), 'RIFF')
})

test('the save and all three tracklists stay unchanged across the entire simulation', async (t) => {
  const { save, get, change } = await demo(t)
  assert.match(
    save.uri,
    /^at:\/\/did:web:listener\.example\/uk\.co\.jedthompson\.music\.library\.track\//,
  )
  assert.deepEqual(save.value, { ...unmatched, release: { title: 'Low Water' }, catalogueIds: [a] })
  const releases = await get('/api/releases')
  for (const state of [
    'replacement',
    'withdrawn',
    'unreachable',
    'unsupported',
    'failure',
    'original',
  ]) {
    await change(state)
    assert.deepEqual(await get('/api/save'), save)
    assert.deepEqual(await get('/api/releases'), releases)
  }
})
