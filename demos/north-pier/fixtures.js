const did = 'did:web:tidetables.example'
const artist = { name: 'The Tide Tables', did }
const recording = (key) => 'at://' + did + '/example.music.recording/' + key

export const save = {
  uri: 'at://did:web:listener.example/uk.co.jedthompson.music.library.track/3jzfcijpj2z2e',
  value: {
    $type: 'uk.co.jedthompson.music.library.track',
    title: 'North Pier',
    artistCredits: [{ name: artist.name }],
    release: { title: 'Low Water' },
    catalogueIds: [recording('A')],
  },
}

export const releases = [
  { title: 'Low Water', tracks: [...'CDAEFGHIJK'].map(recording) },
  { title: 'North Pier', tracks: [recording('A')] },
  { title: 'Low Water (Anniversary Edition)', tracks: [...'CDBEFGHIJKLM'].map(recording) },
]

const titles = {
  A: 'North Pier',
  B: 'North Pier (2030 Remaster)',
  C: 'First Ferry',
  D: 'Salt on the Windows',
  E: 'The Crossing',
  F: 'The Long Way Home',
  G: 'Low Water',
  H: 'A Light in the Kitchen',
  I: 'Shipping Forecast',
  J: 'Half a Mile Out',
  K: 'Last Ferry',
  L: 'North Pier (Acoustic)',
  M: 'North Pier (Live at the Harbour)',
}

const recordings = new Map(
  Object.entries(titles).map(([key, title]) => [
    recording(key),
    { title, artistCredits: [artist], sources: [] },
  ]),
)
recordings.get(recording('E')).artistCredits = [
  { ...artist, joinPhrase: ' feat. ' },
  { name: 'Kai', catalogueIds: ['catalogue.example:artist-42'] },
]
recordings.get(recording('B')).sources = [{ provider: 'beacon.example', trackId: '381' }]

const original = { provider: 'harbour.example', trackId: '42' }
const replacement = { provider: 'beacon.example', trackId: '209' }
export const listings = new Map([
  ['original', [original]],
  ['replacement', [replacement]],
  ['withdrawn', []],
  ['unreachable', null],
  ['unsupported', [{ provider: 'stream.example', trackId: '12345' }]],
  ['failure', [replacement]],
])

export function readRecording(uri, scenario) {
  const value = recordings.get(uri)
  if (!value) return { status: 404 }
  if (uri !== recording('A')) return { status: 200, value }
  const sources = listings.get(scenario)
  if (!sources) return { status: 503 }
  return { status: 200, value: { ...value, durationMs: 214000, sources } }
}

// The distributors serve files independently of the band's recording lookup.
export function media(path, scenario) {
  if (path === '/media/beacon/381.wav') return { file: 'remaster' }
  if (path === '/media/harbour/42.wav') {
    return scenario === 'original' ? { file: 'studio' } : { status: 410 }
  }
  if (path === '/media/beacon/209.wav') {
    if (scenario === 'failure') return { status: 503 }
    return scenario === 'replacement' ? { file: 'studio' } : { status: 410 }
  }
  return { status: 404 }
}
