// This local reader knows one band's draft recording collection.
export function savedRecording(save) {
  const address = /^at:\/\/did:web:tidetables\.example\/example\.music\.recording\/[A-Z]$/
  if (!Array.isArray(save.catalogueIds)) return
  return save.catalogueIds.find((id) => typeof id === 'string' && address.test(id))
}

export function credit(recording) {
  const artists = recording.artistCredits ?? []
  return artists
    .map(({ name, joinPhrase }, i) => name + (joinPhrase ?? (i < artists.length - 1 ? ', ' : '')))
    .join('')
}

// Only promote a direct song link. Album, artist and playlist IDs are different items.
export function appleSong(url) {
  if (typeof url !== 'string') return
  const song =
    /^https:\/\/music\.apple\.com\/([a-z]{2})\/song\/(?:[a-zA-Z0-9_-]+\/)?([1-9]\d*)$/.exec(url)
  if (!song) return
  const [, region, id] = song
  return { url, embed: 'https://embed.music.apple.com/' + region + '/song/' + id }
}

// These adapters only accept track numbers and return local media paths.
const providers = new Map([
  ['harbour.example', { name: 'Harbour Audio', base: '/media/harbour/' }],
  ['beacon.example', { name: 'Beacon Audio', base: '/media/beacon/' }],
])

function localClip(source) {
  const host = providers.get(source?.provider)
  if (!host || typeof source.trackId !== 'string' || !/^\d+$/.test(source.trackId)) return
  return { kind: 'listed', name: host.name, path: host.base + source.trackId + '.wav' }
}

// Browsers can reuse buffered audio despite no-store. Contact the distributor
// for each new play, keeping the same URL while pausing and resuming.
export function freshMediaUrl(clip) {
  return clip.path + '?play=' + crypto.randomUUID()
}

export function resolveSource(recording) {
  if (!Array.isArray(recording?.sources)) return { kind: 'unknown' }
  if (recording.sources.length === 0) return { kind: 'empty' }
  for (const source of recording.sources) {
    const clip = localClip(source)
    if (clip) return clip
  }
  const first = recording.sources.find((source) => typeof source?.provider === 'string')
  return { kind: 'unsupported', provider: first?.provider ?? 'this listing' }
}

async function read(uri, get) {
  try {
    const record = await get('/api/recording?uri=' + encodeURIComponent(uri))
    if (record.uri === uri) return record.value
  } catch {
    // A missing recording leaves its slot unresolved. Other releases still work.
  }
  return null
}

export async function readCatalogue(save, get) {
  const saved = savedRecording(save)
  const releases = await get('/api/releases')
  const addresses = new Set(releases.flatMap((release) => release.tracks))
  if (saved) addresses.add(saved)
  const entries = await Promise.all([...addresses].map(async (uri) => [uri, await read(uri, get)]))
  const records = new Map(entries)

  return {
    saved,
    recording: records.get(saved),
    releases: releases.map(({ title, tracks }) => ({
      title,
      tracks: tracks.map((uri) => ({ uri, saved: uri === saved, recording: records.get(uri) })),
    })),
  }
}
