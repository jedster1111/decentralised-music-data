import { isObject } from './http'
import { collections } from './library'

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function credit(parts: unknown) {
  if (!Array.isArray(parts) || !parts.length) return undefined
  let result = ''
  for (const part of parts) {
    if (!isObject(part) || !text(part.name)) return undefined
    result += text(part.name) + (typeof part.joinphrase === 'string' ? part.joinphrase : '')
  }
  return result.trim()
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
  return {
    title,
    label,
    compilation: types.includes('Compilation'),
    official: text(raw.status).toLowerCase() === 'official',
  }
}

function appearances(raw: unknown) {
  const releases = Array.isArray(raw) ? raw.map(releaseInfo).filter((r) => r !== undefined) : []
  // Pick a useful example within each match. Never reorder recordings.
  const official = releases.filter((r) => r.official)
  const choices = official.length ? official : releases
  const lead = choices.find((r) => !r.compilation) ?? choices[0]
  const others = [...new Set(releases.map((r) => r.title))].filter((title) => title !== lead?.title)
  return { lead, others }
}

function candidate(raw: unknown) {
  if (!isObject(raw)) return
  const id = text(raw.id).toLowerCase()
  const title = text(raw.title)
  if (!title || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) return
  const artistCredit = credit(raw['artist-credit'])
  const value = collections.recording.$ifMatches({
    $type: collections.recording.$type,
    title,
    ...(artistCredit && { artistCredit }),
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
  return { id, value, duration, year, note, ...appearances(raw.releases) }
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
  return { cooldown, results: parseResults(data) }
}
