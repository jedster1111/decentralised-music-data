import assert from 'node:assert/strict'
import test from 'node:test'
import { appleSong, credit } from './public/catalogue.js'
import {
  artist,
  listener,
  readLibrary,
  readSource,
  recordingAddress,
} from './public/publicRecords.js'

const track = 'uk.co.jedthompson.music.library.track'
const recording = 'uk.co.jedthompson.music.catalogue.recording'
const uri = 'at://' + artist + '/' + recording + '/3n5byzkyd4k2i'
const url = 'https://music.apple.com/gb/song/281953327'
const value = { $type: track, title: 'Windowlicker', catalogueIds: [uri] }
const song = {
  $type: recording,
  title: 'Windowlicker',
  artistCredits: [{ name: 'Aphex Twin' }],
  sources: [{ url }],
}

function repository(t, did, respond) {
  const service = [
    { id: '#atproto_pds', type: 'AtprotoPersonalDataServer', serviceEndpoint: 'https://pds.test' },
  ]
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    assert.equal(options.credentials, 'omit')
    assert.equal(options.redirect, 'error')
    if (input === 'https://plc.directory/' + did) return Response.json({ id: did, service })
    const endpoint = new URL(input)
    assert.equal(endpoint.origin, 'https://pds.test')
    assert.equal(endpoint.searchParams.get('repo'), did)
    return Response.json(respond(endpoint.pathname, Object.fromEntries(endpoint.searchParams)))
  })
}

test('only direct HTTPS song links generate an Apple frame for that storefront and ID', () => {
  const embed = 'https://embed.music.apple.com/gb/song/281953327'
  assert.deepEqual(appleSong(url), { url, embed })
  assert.equal(appleSong(url.replace('/song/', '/song/windowlicker/')).embed, embed)
  for (const other of [
    null,
    {},
    url.replace('https:', 'http:'),
    url.replace('.com', '.com.example'),
    url.replace('.com', '.com@elsewhere.example'),
    url.replace('song', 'album'),
    url.replace('song', 'artist'),
    url.replace('/song/', '/song/%2e%2e/'),
    url + '/more',
    url + '#id',
    url + '?i=2',
    url + 'x',
    'https://music.apple.com/gb/song/0',
  ])
    assert.equal(appleSong(other), undefined)
})

test('only a top-level, exact DID, collection and TID can identify the test recording', () => {
  for (const other of [
    uri + '#title',
    uri + '/other',
    uri.replace(artist, listener),
    uri.replace(recording, track),
    uri.replace('3n5byzkyd4k2i', 'A'),
  ]) {
    assert.equal(recordingAddress({ catalogueIds: [other], release: value }), undefined)
  }
  assert.equal(recordingAddress({ catalogueIds: ['example.org:42', uri] }), uri)
})

test('paginated tracks survive missing credits, release and bad neighbours', async (t) => {
  const prefix = 'at://' + listener + '/' + track + '/'
  const saved = { uri: prefix + '3jzfcijpj2z2c', value }
  const other = { uri: prefix + '3jzfcijpj2z2d', value: { $type: track, title: 'North Pier' } }
  repository(t, listener, (path, params) => {
    assert.equal(path, '/xrpc/com.atproto.repo.listRecords')
    assert.equal(params.collection, track)
    return params.cursor === 'next'
      ? { records: [other, saved] }
      : {
          records: [null, saved, { ...other, value: { ...value, artistCredits: [null] } }],
          cursor: 'next',
        }
  })
  assert.deepEqual(await readLibrary(), { saves: [saved, other], skipped: 3 })
  assert.equal(credit(value), '')
  assert.match((await readSource(other.value)).message, /no recording link/)
})

test('the saved address is read again for each selection, including withdrawal and mismatch', async (t) => {
  let record = { uri, value: song }
  repository(t, artist, (path, params) => {
    assert.equal(path, '/xrpc/com.atproto.repo.getRecord')
    assert.equal(params.rkey, '3n5byzkyd4k2i')
    assert.equal(params.collection, recording)
    return record
  })
  assert.equal((await readSource(value)).apple.url, url)
  record = { uri, value: { ...song, sources: [] } }
  assert.match((await readSource(value)).message, /no current sources/)
  record.value.sources = [{ url: 'https://example.org/song' }]
  assert.match((await readSource(value)).message, /No supported/)
  record = { uri: uri + 'b', value: song }
  await assert.rejects(readSource(value), /Unexpected recording/)
  record = { uri, value: { ...song, $type: track } }
  await assert.rejects(readSource(value), /Unexpected recording/)
})
