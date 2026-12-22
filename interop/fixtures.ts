// Test data only. The three readers make their own validation and matching decisions.
import unmatched from '../examples/library/track/3jzfcijpj2z2c.json' with { type: 'json' }
import song from '../examples/catalogue/recording/3n5byzkyd4k2i.json' with { type: 'json' }
import single from '../examples/catalogue/release/3n5byzkyd4l2i.json' with { type: 'json' }
// @ts-expect-error The standalone 004B demo uses plain JavaScript.
import { save } from '../demos/north-pier/fixtures.js'

export const did = 'did:plc:jjo5byrotxycqwottwh2tlfd'
export const handle = 'music-data-test.bsky.social'
const origin = 'https://sample.bsky.network'
export const track = unmatched.$type
export const artist = 'uk.co.jedthompson.music.library.artist'
export const release = 'uk.co.jedthompson.music.library.release'
export const a = 'at://did:web:tidetables.example/example.music.recording/A'
export const b = 'at://did:web:tidetables.example/example.music.recording/B'
export const exact = '11111111-2222-4333-8444-555555555555'
export const broad = '66666666-7777-4888-8999-aaaaaaaaaaaa'
export const mb = 'musicbrainz.org:' + exact
const shared = 'musicbrainz.org:' + broad
const other = 'catalogue.example:Studio:AbC:42'
const audio = 'at://did:web:host.example/example.host.audio/3jzfcijpj2z2a'

type Value = { $type: string; catalogueIds?: string[]; [key: string]: unknown }
function record(value: Value, key = '3jzfcijpj2z2e') {
  return { uri: `at://${did}/${value.$type}/${key}`, cid: 'simulated-' + key, value }
}
type Entry = ReturnType<typeof record>

const studio: Value = save.value
const original = record(unmatched)
export const confirmed = record(studio)
const withIds = (...catalogueIds: string[]) => record({ ...studio, catalogueIds })
const remaster = record(
  {
    ...studio,
    title: 'North Pier (2030 Remaster)',
    release: { title: 'Low Water (Anniversary Edition)' },
    catalogueIds: [b],
  },
  '3jzfcijpj2z2f',
)
const neighbour = record({ ...unmatched, title: 'First Ferry' }, '3jzfcijpj2z2g')
const guest = record({
  $type: track,
  title: 'Sea Glass',
  artistCredits: [{ name: 'The Breakers' }],
  catalogueIds: ['at://did:plc:aaaaaaaaaaaaaaaaaaaaaaaa/example.music.recording/Mix-42'],
})

function scenario(name: string, kept: Entry[], skipped: Entry[] = []) {
  return { name, kept, skipped }
}
export type Scenario = ReturnType<typeof scenario>
export const aOnly = scenario('A alone', [confirmed])
export const aFirst = scenario('A first', [withIds(a, mb)])
export const aLast = scenario('A last', [withIds(mb, a)])
export const conventional = scenario('Conventional IDs', [withIds(mb, other)])
export const singles = [
  scenario('Title and credit', [original]),
  aOnly,
  conventional,
  aFirst,
  aLast,
  scenario('Three IDs', [withIds(other, mb, a)]),
  scenario('Another artist', [guest]),
]
export const masters = scenario('Separate masters', [confirmed, remaster])
export const ambiguous = scenario('One MusicBrainz ID across masters', [
  withIds(a, shared),
  record({ ...remaster.value, catalogueIds: [shared, b] }, '3jzfcijpj2z2f'),
])

const invalid = {
  'Unrelated record': 'at://did:web:tidetables.example/example.music.release/A',
  'Handle authority': 'at://tidetables.example/example.music.recording/A',
  'Missing key': 'at://did:web:tidetables.example/example.music.recording',
  'Invalid DID': 'at://did:web:/example.music.recording/A',
  'Malformed escape': 'at://did:web:tidetables%GZ.example/example.music.recording/A',
  'Extra path': a + '/extra',
  Query: a + '?version=1',
  Fragment: a + '#/title',
  'Reserved key': a.slice(0, -1) + '..',
}
function misplaced(label: string, id: string) {
  const catalogueIds = [id]
  return scenario(
    label,
    [neighbour],
    [
      record({ $type: artist, name: 'The Tide Tables', catalogueIds }),
      record({ $type: release, title: 'Low Water', catalogueIds }),
      record({ ...unmatched, artistCredits: [{ name: 'The Tide Tables', catalogueIds }] }),
      record({ ...unmatched, release: { title: 'Low Water', catalogueIds } }, '3jzfcijpj2z2f'),
    ],
  )
}
export const badMix = scenario(
  'Distributor audio beside MusicBrainz',
  [neighbour],
  [withIds(mb, audio)],
)

export const recordingUri = single.tracks[0]
export const windowlicker = record({
  $type: track,
  title: song.title,
  artistCredits: song.artistCredits,
  release: { title: single.title },
  catalogueIds: [recordingUri],
  savedAt: '2026-12-22T21:35:30.000Z',
})
const songMb = 'musicbrainz.org:6e2ca4ec-eda1-4ce4-8d65-1d9366ba8079'
export const sameTitle = record({ ...windowlicker.value, catalogueIds: [songMb] }, '3jzfcijpj2z2f')
export const direct = scenario('Artist catalogue', [windowlicker])

export const cases = [
  ...singles,
  masters,
  ambiguous,
  scenario('Distributor audio', [neighbour], [withIds(audio)]),
  badMix,
  ...Object.entries(invalid).flatMap(([label, id]) => [
    scenario(label, [neighbour], [withIds(id)]),
    scenario(label + ' beside MusicBrainz', [neighbour], [withIds(mb, id)]),
  ]),
  misplaced('Wrong level', a),
  direct,
  scenario('Two saves with the same title', [windowlicker, sameTitle]),
  scenario('Artist address without album or credits', [
    record({ $type: track, title: song.title, catalogueIds: [recordingUri] }),
  ]),
  scenario('Artist address beside MusicBrainz', [
    record({ ...windowlicker.value, catalogueIds: [songMb, recordingUri] }),
  ]),
  misplaced('Artist recording outside track IDs', recordingUri),
  scenario(
    'Artist recording with a non-TID key',
    [neighbour],
    [withIds(recordingUri.replace('3n5byzkyd4k2i', 'A'))],
  ),
  scenario(
    'Artist release as a recording',
    [neighbour],
    [withIds(recordingUri.replace(song.$type, single.$type))],
  ),
  scenario(
    'Artist recording with a handle',
    [neighbour],
    [withIds(recordingUri.replace(/did:plc:[a-z2-7]+/, 'thetidetables.bsky.social'))],
  ),
  scenario('Artist recording with a fragment', [neighbour], [withIds(recordingUri + '#/title')]),
]

// Observed disagreement, pending a format decision. Both produce the same page in the same order.
const numeric = withIds(a, 'catalogue.123:x')
const label = 'A beside catalogue.123:x'
export const numericDomain = {
  manager: scenario(label, [numeric, neighbour]),
  mcpAndPlayer: scenario(label, [neighbour], [numeric]),
}

export function repository({ kept, skipped }: Scenario, byDid = false) {
  const responses = new Map<string, unknown>([
    [
      'https://plc.directory/' + did,
      {
        id: did,
        alsoKnownAs: ['at://' + handle],
        service: [
          { id: '#atproto_pds', type: 'AtprotoPersonalDataServer', serviceEndpoint: origin },
        ],
      },
    ],
  ])
  if (!byDid) {
    responses.set(
      'https://public.api.bsky.app/xrpc/com.atproto.identity.resolveHandle?handle=' + handle,
      { did },
    )
  }
  for (const collection of [artist, release, track]) {
    const records = [...skipped, ...kept].filter(({ value }) => value.$type === collection)
    const params = new URLSearchParams({ repo: did, collection, limit: '100' })
    responses.set(origin + '/xrpc/com.atproto.repo.listRecords?' + params, { records })
  }
  // A reader may catch a failed request, so check the request log outside the reader too.
  const unexpected: string[] = []
  const request: typeof fetch = async (input, init) => {
    const url = String(input)
    if (!responses.has(url) || (init?.method ?? 'GET') !== 'GET') {
      unexpected.push(url)
      throw new Error('Unexpected request ' + url)
    }
    const body = responses.get(url)
    responses.delete(url)
    return Response.json(body)
  }
  return {
    request,
    verify() {
      if (unexpected.length) throw new Error('Unexpected requests ' + unexpected.join(', '))
      if (responses.size) throw new Error('Missing requests ' + [...responses.keys()].join(', '))
    },
  }
}
