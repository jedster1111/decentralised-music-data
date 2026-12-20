import { isObject } from '../http'
import { musicBrainzCatalogueId, musicBrainzId } from '../library/catalogue'
import { collections, type ArtistCredit, type Track } from '../library/library'
import { summarizeReleases, type Edition, type ReleaseSummary } from './releases'

export type RecordingMatch = ReleaseSummary & {
  id: string
  value: Track
  year?: string
  score: number
  alternateVersion: boolean
}

export type ParsedResults = { matches: RecordingMatch[]; total: number; skipped: number }

export function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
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
      ...(id && { catalogueIds: [musicBrainzCatalogueId(id)] }),
    })
  }
  return result
}

function releaseInfo(raw: unknown): Edition | undefined {
  if (!isObject(raw)) return
  const group = raw['release-group']
  const title = (isObject(group) && text(group.title)) || text(raw.title)
  if (!title) return
  const groupId = isObject(group) && musicBrainzId(group.id)
  const context = { title, ...(groupId && { catalogueIds: [musicBrainzCatalogueId(groupId)] }) }
  if (!collections.track.releaseContext.matches(context)) return
  return {
    editionId: text(raw.id),
    context,
    key: groupId || 'title:' + title,
    official: text(raw.status).toLowerCase() === 'official',
    ...classifyRelease(group),
  }
}

function classifyRelease(group: unknown) {
  const primary = isObject(group) ? text(group['primary-type']) : ''
  const secondary = isObject(group) && group['secondary-types']
  const types = Array.isArray(secondary) ? secondary.map(text).filter(Boolean) : []
  const label = [...types, primary].filter(Boolean).join(' · ')
  const alternate = types.some((type) => ['Live', 'Remix', 'DJ-mix'].includes(type))
  return {
    label,
    alternate,
    albumOrSingle:
      ['Album', 'Single'].includes(primary) && !alternate && !types.includes('Compilation'),
    compilation: types.includes('Compilation'),
  }
}

function parseEditions(raw: unknown) {
  return Array.isArray(raw) ? raw.map(releaseInfo).filter((r) => r !== undefined) : []
}

export function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

function recordingScore(score: unknown) {
  return typeof score === 'number' && score >= 0 && score <= 100 ? score : 0
}

function hasAlternateVersionLabel(title: string, note: string) {
  return (
    /\b(live|remix|music video|dj[-‐ ]?mix)\b/i.test(note) ||
    /[([][^)\]]*\b(live|remix|dj[-‐ ]?mix)\b/i.test(title)
  )
}

function trackMetadata(durationMs: unknown, version: string) {
  return {
    ...(isPositiveInteger(durationMs) && { durationMs }),
    ...(version && { version }),
  }
}

function parseRecording(raw: unknown): RecordingMatch | undefined {
  if (!isObject(raw)) return
  const id = musicBrainzId(raw.id)
  const title = text(raw.title)
  if (!title || !id) return
  const releases = summarizeReleases(parseEditions(raw.releases))
  const note = text(raw.disambiguation)
  const value = previewTrack(raw, id, title, note, releases)
  if (!value) return
  const year = text(raw['first-release-date']).match(/^\d{4}\b/)?.[0]
  const score = recordingScore(raw.score)
  const alternateVersion =
    raw.video === true || releases.alternateOnly || hasAlternateVersionLabel(title, note)
  return { id, value, year, score, alternateVersion, ...releases }
}

function previewTrack(
  raw: Record<string, unknown>,
  id: string,
  title: string,
  note: string,
  releases: ReleaseSummary,
) {
  const artistCredits = credits(raw['artist-credit'])
  const release = releases.options[0]?.context
  return collections.track.$ifMatches({
    $type: collections.track.$type,
    title,
    ...trackMetadata(raw.length, note),
    ...(release && { release }),
    ...(artistCredits && { artistCredits }),
    catalogueIds: [musicBrainzCatalogueId(id)],
  })
}

export function parseResults(data: unknown): ParsedResults {
  if (!isObject(data) || !Array.isArray(data.recordings))
    throw new Error('Invalid MusicBrainz results.')
  const matches = data.recordings.map(parseRecording).filter((item) => item !== undefined)
  const total =
    typeof data.count === 'number' &&
    Number.isSafeInteger(data.count) &&
    data.count >= data.recordings.length
      ? data.count
      : data.recordings.length
  return { matches, total, skipped: data.recordings.length - matches.length }
}
