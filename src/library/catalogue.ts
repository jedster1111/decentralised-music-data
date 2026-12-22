import { parseAtUriString } from '@atproto/syntax'
import { recording } from '../generated/uk/co/jedthompson/music/catalogue.ts'

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const domainLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

export function musicBrainzId(input: unknown) {
  const id = typeof input === 'string' ? input.trim().toLowerCase() : ''
  return uuid.test(id) ? id : undefined
}

export function musicBrainzCatalogueId(id: string) {
  return 'musicbrainz.org:' + id
}

function recordingCollection(value: string) {
  if (!value.startsWith('at://did:') || /%(?![0-9a-f]{2})/i.test(value)) return
  const parsed = parseAtUriString(value, { type: 'public' })
  if (!parsed.success) return
  const { collection, rkey, hash } = parsed.value
  if (!rkey || hash !== undefined) return
  if (collection === 'example.music.recording') return collection
  if (collection === recording.$type && recording.main.keySchema.matches(rkey)) return collection
}

export function isRecordingUri(value: string) {
  return recordingCollection(value) !== undefined
}

export function isCatalogueRecordingUri(value: string) {
  return recordingCollection(value) === recording.$type
}

export function isTrialRecordingUri(value: string) {
  return recordingCollection(value) === 'example.music.recording'
}

export function parseCatalogueId(value: string) {
  const separator = value.indexOf(':')
  if (separator < 1 || separator > 253) throw new Error('Invalid catalogue domain')
  const domain = value.slice(0, separator)
  const id = value.slice(separator + 1)
  if (!domain.includes('.') || !domain.split('.').every((label) => domainLabel.test(label)))
    throw new Error('Invalid catalogue domain')
  if (!id.trim() || new TextEncoder().encode(id).length > 1024)
    throw new Error('Invalid catalogue ID')
  if (domain === 'musicbrainz.org' && !uuid.test(id)) throw new Error('Invalid MusicBrainz ID')
  return { domain, id }
}
