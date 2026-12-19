import { expect, test } from 'vitest'
import { loadExamples } from './examples'
import { describe, formatCredits, readSave, search } from './library'

const saves = loadExamples()

test.each(['track', 'release'])(
  '%s preserves ordered collaborators and independent artist references',
  (collection) => {
    const artistCredits = [
      {
        name: 'A',
        joinPhrase: ' & ',
        references: [
          { catalogue: 'one.example', id: 'abc' },
          { catalogue: 'two.example', id: '123' },
        ],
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
    expect(save.value.references).toBeUndefined()
    for (const invalid of [
      [],
      [{}],
      [{ name: ' ' }],
      [{ name: 'A', references: [{ id: 'abc' }] }],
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
  expect(album.references).toEqual([
    { catalogue: 'musicbrainz.org', id: '6e335887-60ba-38f0-95af-fae7774336bf' },
  ])
  expect(song.$type).toBe('uk.co.jedthompson.music.library.track')
  expect(song.references).toEqual([
    { catalogue: 'musicbrainz.org', id: 'b1a9c0e9-d987-4042-ae91-78d6a3267d69' },
  ])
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
  expect(pier.references).toBeUndefined()
  expect(describe(pier).credit).toBe('The Tide Tables')
  expect(saves.filter((s) => s.value.savedAt).map((s) => describe(s.value).title)).toEqual([
    'In Rainbows',
  ])
})
