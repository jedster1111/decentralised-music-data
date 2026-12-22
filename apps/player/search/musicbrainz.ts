import { isObject } from '../../../shared/http'
import { musicBrainzCatalogueId, musicBrainzId } from '../../../shared/identifiers'
import {
  collections,
  type Artist,
  type ArtistCredit,
  type Track,
  type Release,
} from '../library/library'
import { summarizeReleases, type Edition, type ReleaseSummary } from './releases'

export type RecordingMatch = ReleaseSummary & {
  id: string
  value: Track
  year?: string
  score: number
  alternateVersion: boolean
}

type CatalogueMatch<T extends Artist | Release> = {
  id: string
  value: T
  year?: string
  label: string
  note: string
  score: number
}
export type ReleaseMatch = CatalogueMatch<Release>
type ArtistMatch = CatalogueMatch<Artist>
export type Match = RecordingMatch | ReleaseMatch | ArtistMatch
export type ParsedResults<T extends Match = Match> = {
  matches: T[]
  total: number
  skipped: number
}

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

function matchScore(score: unknown) {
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

function parseMusic(raw: unknown) {
  if (!isObject(raw)) return
  const id = musicBrainzId(raw.id)
  const title = text(raw.title)
  if (!id || !title) return
  const artistCredits = credits(raw['artist-credit'])
  const fields = {
    title,
    catalogueIds: [musicBrainzCatalogueId(id)],
    ...(artistCredits && { artistCredits }),
  }
  const year = text(raw['first-release-date']).match(/^\d{4}\b/)?.[0]
  return {
    raw,
    fields,
    note: text(raw.disambiguation),
    match: { id, year, score: matchScore(raw.score) },
  }
}

function parseRecording(input: unknown): RecordingMatch | undefined {
  const music = parseMusic(input)
  if (!music) return
  const { raw, fields, note, match } = music
  const releases = summarizeReleases(parseEditions(raw.releases))
  const release = releases.options[0]?.context
  const value = collections.track.$ifMatches({
    $type: collections.track.$type,
    ...fields,
    ...trackMetadata(raw.length, note),
    ...(release && { release }),
  })
  if (!value) return
  const alternateVersion =
    raw.video === true || releases.alternateOnly || hasAlternateVersionLabel(fields.title, note)
  return { ...match, value, alternateVersion, ...releases }
}

function parseGroup(input: unknown): ReleaseMatch | undefined {
  const music = parseMusic(input)
  if (!music) return
  const { raw, fields, note, match } = music
  const value = collections.release.$ifMatches({ $type: collections.release.$type, ...fields })
  if (!value) return
  return { ...match, value, label: classifyRelease(raw).label, note }
}

function parseArtist(raw: unknown): ArtistMatch | undefined {
  if (!isObject(raw)) return
  const id = musicBrainzId(raw.id)
  const name = text(raw.name)
  if (!id || !name) return
  const value = collections.artist.$ifMatches({
    $type: collections.artist.$type,
    name,
    catalogueIds: [musicBrainzCatalogueId(id)],
  })
  if (!value) return
  const area = isObject(raw.area) ? text(raw.area.name) : ''
  const label = [text(raw.type), area || text(raw.country)].filter(Boolean).join(' · ')
  return { id, value, label, note: text(raw.disambiguation), score: matchScore(raw.score) }
}

function parsePage<T extends Match>(
  data: unknown,
  field: string,
  parse: (raw: unknown) => T | undefined,
): ParsedResults<T> {
  if (!isObject(data)) throw new Error('Invalid MusicBrainz results.')
  const rows = data[field]
  if (!Array.isArray(rows)) throw new Error('Invalid MusicBrainz results.')
  const matches = rows.map(parse).filter((item): item is T => item !== undefined)
  const total =
    typeof data.count === 'number' && Number.isSafeInteger(data.count) && data.count >= rows.length
      ? data.count
      : rows.length
  return { matches, total, skipped: rows.length - matches.length }
}

export function parseResults(data: unknown) {
  return parsePage(data, 'recordings', parseRecording)
}

export function parseReleaseGroups(data: unknown) {
  return parsePage(data, 'release-groups', parseGroup)
}

export function parseArtists(data: unknown) {
  return parsePage(data, 'artists', parseArtist)
}
