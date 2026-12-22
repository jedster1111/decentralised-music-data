import { expect, test } from 'vitest'
import song from '../../examples/catalogue/recording/3n5byzkyd4k2i.json'
import single from '../../examples/catalogue/release/3n5byzkyd4l2i.json'
import { recording, release } from '../generated/uk/co/jedthompson/music/catalogue'
import { isCatalogueRecordingUri } from './catalogue'

test('the test release identifies its recording by publisher, collection and TID', () => {
  expect(recording.$parse(song)).toEqual(song)
  expect(release.$parse(single)).toEqual(single)
  expect(release.main.keySchema.matches('3n5byzkyd4l2i')).toBe(true)
  const artist = 'did:plc:ghxhnq7kuk2yazw23k3tnoau'
  expect(single.tracks).toEqual(['at://' + artist + '/' + recording.$type + '/3n5byzkyd4k2i'])
  expect(single.tracks.every(isCatalogueRecordingUri)).toBe(true)
  expect(isCatalogueRecordingUri('at://did:web:tidetables.example/example.music.recording/A')).toBe(
    false,
  )
})

test('both catalogue records require a title and ordered artist credits', () => {
  for (const [schema, example] of [
    [recording, song],
    [release, single],
  ] as const) {
    const artists = [{ name: 'First', joinPhrase: ' & ' }, { name: 'Second' }]
    expect(schema.$parse({ ...example, artistCredits: artists }).artistCredits).toEqual(artists)
    for (const invalid of [
      { title: undefined },
      { title: '' },
      { title: 'é'.repeat(2049) },
      { artistCredits: undefined },
      { artistCredits: [] },
      { artistCredits: [{ name: '' }] },
    ])
      expect(schema.$matches({ ...example, ...invalid })).toBe(false)
  }
})

test('a recording can withdraw its last source and a release needs an AT URI', () => {
  expect(recording.$matches({ ...song, sources: [] })).toBe(true)
  for (const sources of [undefined, [{}], [{ url: 'no scheme' }], [song.sources[0].url]]) {
    expect(recording.$matches({ ...song, sources })).toBe(false)
  }
  for (const tracks of [undefined, [], [song.sources[0].url]]) {
    expect(release.$matches({ ...single, tracks })).toBe(false)
  }
})
