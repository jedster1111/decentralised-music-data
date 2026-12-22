import { expect, test } from 'vitest'
import { parseCatalogueId } from '../../../shared/identifiers'
import { loadExamples } from './examples'
import { describe, formatCredits, search } from './display'
import { readSave } from './library'

const saves = loadExamples()

test('track metadata is optional, validated and searchable without a separate release save', () => {
  const read = (fields: object) =>
    readSave('track', '3jzfcijpj2z2c', {
      $type: 'uk.co.jedthompson.music.library.track',
      title: 'Track',
      ...fields,
    })
  const save = read({
    version: 'Club mix',
    release: { title: 'Anthology', catalogueIds: ['example.org:abc:123'] },
    durationMs: 255386,
  })
  expect(search([save], 'anthology')).toEqual([save])
  expect(search([save], 'club mix')).toEqual([save])
  for (const fields of [
    { durationMs: 0 },
    { durationMs: 1.1 },
    { durationMs: -1 },
    { version: ' ' },
    { release: {} },
    { release: { title: ' ' } },
    { release: { title: 'EP', catalogueIds: ['invalid'] } },
    { release: [{ title: 'EP' }] },
  ])
    expect(() => read(fields)).toThrow()
})

test('split at the first colon and preserve the opaque ID verbatim', () => {
  const entry = 'music.catalogue.example:Artist:abc/DEF:9 '
  expect(parseCatalogueId(entry)).toEqual({
    domain: 'music.catalogue.example',
    id: 'Artist:abc/DEF:9 ',
  })
  const raw = {
    $type: 'uk.co.jedthompson.music.library.artist',
    name: 'Example',
    catalogueIds: [entry],
  }
  expect(readSave('artist', '3jzfcijpj2z2a', raw).value).toEqual(raw)
})

test('invalid domains and malformed IDs cannot enter the membership index', () => {
  const read = (catalogueIds: unknown) =>
    readSave('track', '3jzfcijpj2z2c', {
      $type: 'uk.co.jedthompson.music.library.track',
      title: 'Example',
      catalogueIds,
    })
  for (const invalid of [
    'no-separator',
    'mbz:abc',
    'Example.org:item',
    '-bad.example:x',
    'a..b:x',
    'example.org:  ',
    'musicbrainz.org:invalid',
    'example.org:' + 'x'.repeat(1025),
  ]) {
    expect(() => read([invalid])).toThrow()
  }
  expect(() => read([])).toThrow()
})

test.each(['track', 'release'])(
  '%s preserves ordered collaborators and independent artist catalogue IDs',
  (collection) => {
    const artistCredits = [
      {
        name: 'A',
        joinPhrase: ' & ',
        catalogueIds: ['one.example:abc', 'two.example:123'],
      },
      { name: 'B' },
    ]
    const raw = {
      $type: 'uk.co.jedthompson.music.library.' + collection,
      title: 'Duet',
      artistCredits,
    }
    const save = readSave(collection, '3jzfcijpj2z2c', raw)
    expect(save.value).toEqual(raw)
    expect(describe(save.value).credit).toBe('A & B')
    expect(search([save], 'B')).toEqual([save])
    expect(save.value.catalogueIds).toBeUndefined()
    for (const invalid of [
      [],
      [{}],
      [{ name: ' ' }],
      [{ name: 'A', catalogueIds: [{ id: 'abc' }] }],
      [{ name: 'A', catalogueIds: ['musicbrainz.org:invalid'] }],
    ]) {
      expect(() =>
        readSave(collection, '3jzfcijpj2z2c', { ...raw, artistCredits: invalid }),
      ).toThrow()
    }
  },
)

test('a single credited name stays intact and explicit separators are preserved', () => {
  expect(formatCredits([{ name: 'A & B' }])).toBe('A & B')
  expect(formatCredits([{ name: 'A', joinPhrase: '' }, { name: 'B' }])).toBe('AB')
  expect(
    formatCredits([
      { name: 'A', joinPhrase: ' (' },
      { name: 'B', joinPhrase: ')' },
    ]),
  ).toBe('A (B)')
  expect(formatCredits()).toBeUndefined()
})

test('the four explicit saves validate, with distinct addresses', () => {
  expect(saves).toHaveLength(4)
  expect(new Set(saves.map((save) => save.key)).size).toBe(4)
  expect(saves.map(({ value }) => describe(value).title).sort()).toEqual([
    'Bohemian Rhapsody',
    'In Rainbows',
    'North Pier',
    'Radiohead',
  ])
})

test('release and track saves retain the MusicBrainz release group and recording IDs', () => {
  const album = search(saves, 'In Rainbows')[0].value
  const song = search(saves, 'Bohemian Rhapsody')[0].value
  expect(album.$type).toBe('uk.co.jedthompson.music.library.release')
  expect(album.catalogueIds).toEqual(['musicbrainz.org:6e335887-60ba-38f0-95af-fae7774336bf'])
  expect(song.$type).toBe('uk.co.jedthompson.music.library.track')
  expect(song.catalogueIds).toEqual(['musicbrainz.org:b1a9c0e9-d987-4042-ae91-78d6a3267d69'])
})

test('a track requires a title', () => {
  const raw = { $type: 'uk.co.jedthompson.music.library.track' }
  const read = (data: unknown) => readSave('track', '3jzfcijpj2z2c', data)
  expect(() => read(raw)).toThrow()
  expect(read({ ...raw, title: 'North Pier' }).value).toHaveProperty('title')
})

test('credits are searchable without creating artist saves', () => {
  expect(search(saves, ' QUEEN ').map((s) => describe(s.value).title)).toEqual([
    'Bohemian Rhapsody',
  ])
  expect(search(saves, 'radiohead')).toHaveLength(2)
})

test('unmatched tracks and unknown dates stay intact', () => {
  const pier = search(saves, 'north pier')[0].value
  expect(pier.catalogueIds).toBeUndefined()
  expect(describe(pier).credit).toBe('The Tide Tables')
  expect(saves.filter((s) => s.value.savedAt).map((s) => describe(s.value).title)).toEqual([
    'In Rainbows',
  ])
})

test('the combined reader skips blank labels and impossible calendar dates', () => {
  const key = '3jzfcijpj2z2c'
  const track = { $type: 'uk.co.jedthompson.music.library.track', title: 'Song' }
  expect(() => readSave('track', key, { ...track, title: ' ' })).toThrow()
  expect(() =>
    readSave('artist', key, { $type: 'uk.co.jedthompson.music.library.artist', name: ' ' }),
  ).toThrow()
  expect(() => readSave('track', key, { ...track, savedAt: '2026-02-31T01:02:03Z' })).toThrow()
  const savedAt = '2024-02-29T23:30:00-03:00'
  expect(readSave('track', key, { ...track, savedAt }).value.savedAt).toBe(savedAt)
})
