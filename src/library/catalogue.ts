import { parseAtUriString } from '@atproto/syntax'

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const domainLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

export function musicBrainzId(input: unknown) {
  const id = typeof input === 'string' ? input.trim().toLowerCase() : ''
  return uuid.test(id) ? id : undefined
}

export function musicBrainzCatalogueId(id: string) {
  return 'musicbrainz.org:' + id
}

// The trial accepts a whole public recording record, never a handle or a field within it.
export function isRecordingUri(value: string) {
  if (!value.startsWith('at://did:') || /%(?![0-9a-f]{2})/i.test(value)) return false
  const parsed = parseAtUriString(value, { type: 'public' })
  if (!parsed.success) return false
  const { collection, rkey, hash } = parsed.value
  return collection === 'example.music.recording' && !!rkey && hash === undefined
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
