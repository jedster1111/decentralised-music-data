import { expect, test } from 'vitest'
import { collections, readSave, type Save } from './library'
import { id } from '../search/recordingFixtures'
import { indexSaves, membershipFor } from './membership'

const recording = 'musicbrainz.org:' + id

function savedTrack(key: string, catalogueIds: string[]) {
  return readSave('track', key, {
    $type: collections.track.$type,
    title: 'Example',
    catalogueIds,
  })
}

function lookup(saves: Save[], status: 'complete' | 'incomplete' = 'complete') {
  return membershipFor({ status, index: indexSaves('track', saves) }, id)
}

test('keeps both saves for a recording in repository order', () => {
  const first = savedTrack('3jzfcijpj2z2c', ['example.org:other', recording])
  const second = savedTrack('3jzfcijpj2z2d', [recording])
  expect(lookup([first, second])).toEqual({ existing: [first, second], confirmedAbsent: false })
})

test('repeated IDs within one track produce one match', () => {
  const save = savedTrack('3jzfcijpj2z2c', [recording, recording])
  expect(lookup([save]).existing).toEqual([save])
})

test('partial reads establish membership but cannot establish absence', () => {
  const save = savedTrack('3jzfcijpj2z2c', [recording])
  expect(lookup([save], 'incomplete')).toEqual({ existing: [save], confirmedAbsent: false })
  expect(lookup([], 'incomplete').confirmedAbsent).toBe(false)
  expect(lookup([]).confirmedAbsent).toBe(true)
})

test('ignores artist and release IDs even when they match the recording ID', () => {
  const artist = readSave('artist', '3jzfcijpj2z2a', {
    $type: collections.artist.$type,
    name: 'Artist',
    catalogueIds: [recording],
  })
  const track = readSave('track', '3jzfcijpj2z2c', {
    $type: collections.track.$type,
    title: 'Track',
    artistCredits: [{ name: 'Artist', catalogueIds: [recording] }],
    release: { title: 'Album', catalogueIds: [recording] },
  })
  expect(lookup([artist, track]).confirmedAbsent).toBe(true)
})

test('the same identifier in another catalogue is a different track', () => {
  const foreign = savedTrack('3jzfcijpj2z2c', ['example.org:' + id])
  expect(lookup([foreign]).confirmedAbsent).toBe(true)
})
