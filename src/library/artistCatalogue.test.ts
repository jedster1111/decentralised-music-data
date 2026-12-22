import { expect, test } from 'vitest'
import song from '../../examples/catalogue/recording/3n5byzkyd4k2i.json'
import single from '../../examples/catalogue/release/3n5byzkyd4l2i.json'
import band from '../../examples/catalogue/profile/self.json'
import pier from '../../examples/catalogue/recording/3n5c54naqvk2l.json'
import pierSingle from '../../examples/catalogue/release/3n5c54naqvl2l.json'
import { profile, recording, release } from '../generated/uk/co/jedthompson/music/catalogue'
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

test('one profile supplies the default for the North Pier recording and release', () => {
  expect(profile.main.keySchema.matches('self')).toBe(true)
  expect(profile.main.keySchema.matches('3n5c54naqvk2l')).toBe(false)
  expect(profile.$parse(band)).toEqual(band)
  for (const name of [undefined, '', 'é'.repeat(2049)])
    expect(profile.$matches({ ...band, name })).toBe(false)
  expect(recording.$parse(pier)).toEqual(pier)
  expect(release.$parse(pierSingle)).toEqual(pierSingle)
  expect(pierSingle.tracks.every(isCatalogueRecordingUri)).toBe(true)
})

test('both catalogue records require a title and accept only nonempty credit overrides', () => {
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
      { artistCredits: null },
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
