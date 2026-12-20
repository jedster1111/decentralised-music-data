import { expect, test } from 'vitest'
import { parseArtists, parseResults, parseReleaseGroups } from './musicbrainz'
import { rankMatches } from './ranking'
import { describe, formatCredits } from '../library/display'
import nude from './nude.test.json'
import pixies from './pixies.test.json'
import { id, title, radiohead, track, live } from './recordingFixtures'

test('invalid results are skipped and credited names retain join phrases', () => {
  const result = parseResults({
    recordings: [
      null,
      { id, title: '  ' },
      { id: 'invalid', title },
      { id, title, 'artist-credit': [{ name: 'A', joinphrase: ' feat. ' }, { name: 'B' }] },
    ],
  })
  expect(result.skipped).toBe(3)
  const { artistCredits } = result.matches[0].value
  expect(artistCredits).toEqual([{ name: 'A', joinPhrase: ' feat. ' }, { name: 'B' }])
  expect(formatCredits(artistCredits)).toBe('A feat. B')
})

test('keeps credited spellings, ignores malformed artist IDs and ranks individual collaborators', () => {
  const { matches } = parseResults({
    recordings: [
      track,
      {
        ...track,
        id: 'c01875b4-0928-41e8-9002-a6dba4f4fe2e',
        'artist-credit': [
          { name: 'A', artist: { name: 'Another name', id: radiohead.toUpperCase() } },
          { name: 'B', artist: { id: 'bad' } },
        ],
      },
    ],
  })
  const credits = matches[1].value.artistCredits
  expect(credits).toEqual([
    { name: 'A', catalogueIds: ['musicbrainz.org:' + radiohead] },
    { name: 'B' },
  ])
  expect(formatCredits(credits)).toBe('A, B')
  expect(rankMatches(matches, title, 'B')[0]).toBe(matches[1])
})

test('shows an official appearance ahead of a bootleg without losing the other title', () => {
  const { matches } = parseResults({
    recordings: [
      {
        ...track,
        releases: [
          { title: 'Unofficial anthology', status: 'Bootleg' },
          { title: 'In Rainbows', status: 'Official' },
        ],
      },
    ],
  })
  expect(matches[0].value.release).toEqual({ title: 'In Rainbows' })
  expect(matches[0].options.map((option) => option.context.title)).toEqual([
    'In Rainbows',
    'Unofficial anthology',
  ])
})

test('the selector groups editions by release group ID and keeps distinct namesakes apart', () => {
  const album = '6e335887-60ba-38f0-95af-fae7774336bf'
  const single = '00000000-0000-0000-0000-000000000002'
  const edition = {
    title: 'Edition',
    id: '00000000-0000-0000-0000-000000000001',
    'release-group': { title: 'Same', id: album },
  }
  const [match] = parseResults({
    recordings: [
      {
        ...track,
        releases: [
          edition,
          { ...edition, id: 'another' },
          { ...edition, 'release-group': { title: 'Same', id: single } },
          { ...edition, 'release-group': { id: 'bad' } },
        ],
      },
    ],
  }).matches
  expect(match.options.map((option) => option.context)).toEqual([
    { title: 'Same', catalogueIds: ['musicbrainz.org:' + album] },
    { title: 'Same', catalogueIds: ['musicbrainz.org:' + single] },
    { title: 'Edition' },
  ])
  expect(match.options[0].label).not.toBe(match.options[1].label)
})

test('unknown or invalid optional metadata is omitted', () => {
  for (const length of [0, -1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1, '100']) {
    const [match] = parseResults({
      recordings: [{ id, title, length, disambiguation: '  ', releases: [{ title: ' ' }] }],
    }).matches
    expect(match.value.durationMs).toBeUndefined()
    expect(match.value.version).toBeUndefined()
    expect(match.value.release).toBeUndefined()
  }
})

test('preserves track order and keeps release labels distinct from version notes', () => {
  const liveId = 'c01875b4-0928-41e8-9002-a6dba4f4fe2e'
  const { matches } = parseResults({
    recordings: [
      {
        id: liveId,
        title,
        disambiguation: 'live, London',
        releases: [
          null,
          {
            title: 'From the Basement',
            'release-group': { 'secondary-types': ['Live'], 'primary-type': 'Album' },
          },
        ],
      },
      track,
      { id: 'adb125df-a4dc-446b-987c-9dedd8306363', title, releases: [track.releases[0]] },
    ],
  })
  expect(matches.map((m) => m.id)).toEqual([liveId, id, 'adb125df-a4dc-446b-987c-9dedd8306363'])
  expect(matches[0].value.version).toBe('live, London')
  expect(matches[0].options[0].label).toBe('From the Basement · Live · Album')
  expect(matches[0].year).toBeUndefined()
  expect(matches[2].options[0].label).toBe('Hits · Compilation · Album')
  expect(matches[2].value.version).toBeUndefined()
})

test('a missing question mark does not promote the Pixies live track over Surfer Rosa', () => {
  const { matches } = parseResults(pixies)
  for (const title of ['Where is my mind', 'Where Is My Mind?']) {
    const [first] = rankMatches(matches, title, 'Pixies')
    expect(first.value.release?.title).toBe('Surfer Rosa')
    expect(first.value.title).toBe('Where Is My Mind?')
  }
  expect(rankMatches(matches, 'Where Is My Mind? (live)', 'Pixies')[0]).toBe(matches[2])
})

test('exact title and credit take priority, then score breaks ties in catalogue order', () => {
  const { matches } = parseResults(nude)
  const base = matches[1]
  const other = { ...base, value: { ...base.value, artistCredits: [{ name: 'Other' }] } }
  const lower = { ...base, score: 98 }
  const equal = matches[4]
  const input = [other, lower, base, equal, matches[10]]
  expect(rankMatches(input, ' nude ', 'radioHEAD')).toEqual([
    base,
    equal,
    lower,
    other,
    matches[10],
  ])
  expect(rankMatches(input, 'Nude', '')[0]).toBe(other)
  expect(rankMatches(input, 'Nude (Voodoo Friends remix)', '')[0]).toBe(matches[10])
})

test('studio and live matches share artist identity and remain distinguishable offline', () => {
  const [studio, performance] = parseResults({ recordings: [track, live] }).matches
  expect(describe(studio.value).details).toBe('In Rainbows · 5:18')
  expect(describe(performance.value).details).toBe('Live session · From the Basement · 5:40')
  expect(studio.value.artistCredits).toEqual(performance.value.artistCredits)
  expect(studio.value.catalogueIds).not.toEqual(performance.value.catalogueIds)
})

test('counts distinct official editions for ranking but offers one choice per group', () => {
  const album = {
    status: 'Official',
    'release-group': {
      id: '6e335887-60ba-38f0-95af-fae7774336bf',
      title: 'In Rainbows',
      'primary-type': 'Album',
    },
  }
  const releases = [
    { ...album, id: 'cd' },
    { ...album, id: 'cd' },
    { ...album, id: 'vinyl' },
    { ...album, id: 'bootleg', status: 'Bootleg' },
  ]
  const [match] = parseResults({ recordings: [{ ...track, releases }] }).matches
  expect(match.appearances).toBe(2)
  expect(match.options).toHaveLength(1)
})

test('ranks groups by title and credit, keeping editions and search details out of the save', () => {
  const group = {
    id,
    title,
    'artist-credit': [{ name: 'A', joinphrase: ' & ' }, { name: 'B' }],
    disambiguation: 'original',
    releases: [{ id: live.id }],
  }
  const { matches, skipped } = parseReleaseGroups({
    'release-groups': [
      { ...group, id: live.id, title: 'Different', score: 100 },
      group,
      { ...group, id: null },
      { ...group, title: ' ' },
    ],
  })
  expect(skipped).toBe(2)
  const [first] = rankMatches(matches, title, 'B')
  expect(first.id).toBe(id)
  expect(first.value).toEqual({
    $type: 'uk.co.jedthompson.music.library.release',
    title,
    catalogueIds: ['musicbrainz.org:' + id],
    artistCredits: [{ name: 'A', joinPhrase: ' & ' }, { name: 'B' }],
  })
  expect(() => parseReleaseGroups({ releases: [group] })).toThrow('Invalid MusicBrainz')
})

test('suggests exact artist names first and keeps distinct artists with the same name', () => {
  const { matches } = parseArtists({
    artists: [
      { id, name: 'The Trio Quartet', score: 100 },
      { id: radiohead, name: 'Trio', score: 50, disambiguation: 'First group' },
      { id: live.id, name: 'Trio', score: 75, disambiguation: 'Second group' },
    ],
  })
  expect(rankMatches(matches, '', 'trio').map((match) => match.id)).toEqual([
    live.id,
    radiohead,
    id,
  ])
})
