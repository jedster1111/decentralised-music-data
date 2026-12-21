import assert from 'node:assert/strict'
import { test } from 'node:test'
import { artist, release, track } from '../dist/generated/uk/co/jedthompson/music/library.js'
import { parseSave } from '../dist/saves.js'

const did = 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa'
const key = '3jzfcijpj2z2d'
const value = { $type: track.$type, title: 'Live recording' }

function record(collection, fields) {
  return {
    uri: `at://${did}/${collection.$type}/${key}`,
    value: { $type: collection.$type, ...fields },
  }
}

test('preserve unfamiliar references, ordered credits, joining text and track details', () => {
  const save = record(track, {
    ...value,
    catalogueIds: ['catalogue.example:Recording:12'],
    artistCredits: [
      { name: 'A & B', joinPhrase: ' feat. ', catalogueIds: ['catalogue.example:Ab:C'] },
      { name: 'Kai', joinPhrase: '' },
      { name: 'Trio' },
    ],
    release: { title: 'Concert', catalogueIds: ['album.example:aBc'] },
    version: 'Live',
    durationMs: 12345,
    savedAt: '2026-02-01T09:00:00Z',
    extension: 'extra',
  })
  assert.deepEqual(parseSave(save, did, track.main), save)
})

test('a save needs the requested listener, collection, TID and matching value type', () => {
  for (const uri of [
    `at://did:plc:bbbbbbbbbbbbbbbbbbbbbbbb/${track.$type}/${key}`,
    `at://${did}/${release.$type}/${key}`,
    `at://${did}/${track.$type}/invalid`,
    `at://${did}/${track.$type}/${key}/extra`,
  ]) {
    assert.equal(parseSave({ uri, value }, did, track.main), undefined, uri)
  }
  const wrongType = record(track, { ...value, $type: release.$type })
  assert.equal(parseSave(wrongType, did, track.main), undefined)
})

test('reject impossible dates and preserve a valid leap day with its original offset', () => {
  const valid = record(artist, { name: 'A', savedAt: '2024-02-29T23:15:00.56-04:00' })
  assert.deepEqual(parseSave(valid, did, artist.main), valid)
  for (const savedAt of ['2026-02-31T12:01:00Z', '2025-02-29T12:01:00Z']) {
    assert.equal(parseSave(record(track, { ...value, savedAt }), did, track.main), undefined)
  }
})

test('reject blank top-level text and malformed optional fields at every level', () => {
  assert.equal(parseSave(record(artist, { name: '   ' }), did, artist.main), undefined)
  assert.equal(parseSave(record(release, { title: '   ' }), did, release.main), undefined)
  for (const patch of [
    { title: '   ' },
    { title: '' },
    { title: 'é'.repeat(2049) },
    { durationMs: 0 },
    { durationMs: 1.5 },
    { version: '   ' },
    { savedAt: 'tomorrow' },
    { artistCredits: [] },
    { artistCredits: [{ name: '  ' }] },
    { artistCredits: [{ name: 'Artist', catalogueIds: ['musicbrainz.org:bad'] }] },
    { release: { title: '   ' } },
    { release: { title: 'Album', catalogueIds: ['catalogue.example:  '] } },
    { catalogueIds: [] },
    { catalogueIds: ['Catalogue.example:123'] },
    { catalogueIds: ['catalogue.example:' + 'é'.repeat(513)] },
    { catalogueIds: ['musicbrainz.org:A74B1B7F-71A5-4011-9441-D0B5E4122711'] },
  ]) {
    const save = record(track, { ...value, ...patch })
    assert.equal(parseSave(save, did, track.main), undefined, JSON.stringify(patch))
  }
})
