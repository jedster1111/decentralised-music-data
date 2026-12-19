import { isObject } from './http'
import { collections, formatCredits, type ArtistCredit } from './library'

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function musicBrainzId(input: unknown) {
  const id = text(input).toLowerCase()
  return /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) ? id : undefined
}

function credits(parts: unknown) {
  if (!Array.isArray(parts) || !parts.length) return undefined
  const result: ArtistCredit[] = []
  for (const part of parts) {
    if (!isObject(part) || !text(part.name)) return undefined
    const id = isObject(part.artist) && musicBrainzId(part.artist.id)
    result.push({
      name: text(part.name),
      ...(typeof part.joinphrase === 'string' && { joinPhrase: part.joinphrase }),
      ...(id && { references: [{ catalogue: 'musicbrainz.org', id }] }),
    })
  }
  return result
}

function releaseInfo(raw: unknown) {
  if (!isObject(raw)) return
  const group = raw['release-group']
  const title = (isObject(group) && text(group.title)) || text(raw.title)
  if (!title) return
  const primary = isObject(group) ? text(group['primary-type']) : ''
  const secondary = isObject(group) && group['secondary-types']
  const types = Array.isArray(secondary) ? secondary.map(text).filter(Boolean) : []
  const label = [...types, primary].filter(Boolean).join(' · ')
  const alternate = types.some((type) => ['Live', 'Remix', 'DJ-mix'].includes(type))
  return {
    id: text(raw.id),
    title,
    label,
    alternate,
    albumOrSingle:
      ['Album', 'Single'].includes(primary) && !alternate && !types.includes('Compilation'),
    compilation: types.includes('Compilation'),
    official: text(raw.status).toLowerCase() === 'official',
  }
}

function releaseSummary(raw: unknown) {
  const releases = Array.isArray(raw) ? raw.map(releaseInfo).filter((r) => r !== undefined) : []
  const official = releases.filter((r) => r.official)
  const preferred = official.filter((r) => r.albumOrSingle)
  const appearances = new Set(preferred.map((r) => r.id || r.title)).size
  const choices = official.length ? official : releases
  const lead = preferred[0] ?? choices.find((r) => !r.compilation) ?? choices[0]
  const others = [...new Set(releases.map((r) => r.title))].filter((title) => title !== lead?.title)
  return {
    lead,
    others,
    appearances,
    alternateOnly: choices.length > 0 && choices.every((r) => r.alternate),
  }
}

function candidate(raw: unknown) {
  if (!isObject(raw)) return
  const id = musicBrainzId(raw.id)
  const title = text(raw.title)
  if (!title || !id) return
  const artistCredits = credits(raw['artist-credit'])
  const value = collections.track.$ifMatches({
    $type: collections.track.$type,
    title,
    ...(artistCredits && { artistCredits }),
    references: [{ catalogue: 'musicbrainz.org', id }],
  })
  if (!value) return
  const seconds = typeof raw.length === 'number' ? Math.round(raw.length / 1000) : 0
  const duration =
    Number.isFinite(seconds) && seconds > 0
      ? Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
      : ''
  const year = text(raw['first-release-date']).match(/^\d{4}\b/)?.[0]
  const note = text(raw.disambiguation)
  const score = typeof raw.score === 'number' && raw.score >= 0 && raw.score <= 100 ? raw.score : 0
  const releases = releaseSummary(raw.releases)
  const alternateVersion =
    raw.video === true ||
    releases.alternateOnly ||
    /\b(live|remix|music video|dj[-‐ ]?mix)\b/i.test(note) ||
    /[([][^)\]]*\b(live|remix|dj[-‐ ]?mix)\b/i.test(title)
  return { id, value, duration, year, note, score, alternateVersion, ...releases }
}

const normalize = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()

function titleKey(title: string) {
  // Compare words without changing the query, displayed title or preview.
  const words = normalize(title.replace(/['’]/gu, '').replace(/\p{P}+/gu, ' '))
  return words || normalize(title)
}

export function rankRecordings(
  matches: ReturnType<typeof parseResults>['matches'],
  title: string,
  artist: string,
) {
  const wantedTitle = titleKey(title)
  const wantedArtist = normalize(artist)
  // Stable ties keep the catalogue order. Only rank the submitted search, never edits in progress.
  return matches
    .map((match) => ({
      match,
      title: titleKey(match.value.title) === wantedTitle,
      artist:
        !wantedArtist ||
        normalize(formatCredits(match.value.artistCredits) ?? '') === wantedArtist ||
        !!match.value.artistCredits?.some(({ name }) => normalize(name) === wantedArtist),
    }))
    .sort(
      (a, b) =>
        Number(b.title) - Number(a.title) ||
        Number(b.artist) - Number(a.artist) ||
        Number(a.match.alternateVersion) - Number(b.match.alternateVersion) ||
        b.match.appearances - a.match.appearances ||
        b.match.score - a.match.score,
    )
    .map((item) => item.match)
}

export function parseResults(data: unknown) {
  if (!isObject(data) || !Array.isArray(data.recordings))
    throw new Error('Invalid MusicBrainz results.')
  const matches = data.recordings.map(candidate).filter((item) => item !== undefined)
  const total =
    typeof data.count === 'number' &&
    Number.isSafeInteger(data.count) &&
    data.count >= data.recordings.length
      ? data.count
      : data.recordings.length
  return { matches, total, skipped: data.recordings.length - matches.length }
}

export async function searchRecordings(title: string, artist: string, signal: AbortSignal) {
  const response = await fetch('/api/recordings?' + new URLSearchParams({ title, artist }), {
    headers: { 'X-Recording-Search': '1' },
    credentials: 'omit',
    redirect: 'error',
    signal,
  })
  const data: unknown = await response.json()
  const seconds = isObject(data) && data.cooldownSeconds
  const cooldown =
    typeof seconds === 'number' && Number.isSafeInteger(seconds) && seconds > 0 ? seconds : 0
  if (!response.ok)
    return { cooldown, error: (isObject(data) && text(data.error)) || 'Search failed.' }
  const results = parseResults(data)
  return {
    cooldown,
    results: { ...results, suggested: rankRecordings(results.matches, title, artist) },
  }
}
