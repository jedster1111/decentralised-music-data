import { expect, test } from 'vitest'
import { loadExamples } from './examples'
import { describe, readSave, search } from './library'

const saves = loadExamples()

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

test('a recording requires a title', () => {
  const raw = { $type: 'uk.co.jedthompson.music.library.recording' }
  const read = (data: unknown) => readSave('recording', '3jzfcijpj2z2c', data)
  expect(() => read(raw)).toThrow()
  expect(read({ ...raw, title: 'North Pier' }).value).toHaveProperty('title')
})

test('credits are searchable without creating artist saves', () => {
  expect(search(saves, ' QUEEN ').map((s) => describe(s.value).title)).toEqual([
    'Bohemian Rhapsody',
  ])
  expect(search(saves, 'radiohead')).toHaveLength(2)
})

test('unmatched recordings and unknown dates stay intact', () => {
  const pier = search(saves, 'north pier')[0].value
  expect(pier.references).toBeUndefined()
  expect(describe(pier).credit).toBe('The Tide Tables')
  expect(saves.filter((s) => s.value.savedAt).map((s) => describe(s.value).title)).toEqual([
    'In Rainbows',
  ])
})
