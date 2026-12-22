import { lexEquals } from '@atproto/lex'
import { collections, readSave, type Save, type Track } from './library'
import { checkSave, readAfterWrite } from './writeChecks'
import type { UpdateTrack } from './LibraryWriter'

export function releaseChange(current: Track['release'], next: Track['release']) {
  if (!current) return next ? 'change' : 'same'
  if (current.catalogueIds?.some((id) => next?.catalogueIds?.includes(id))) return 'same'
  if (current.title === next?.title && !next.catalogueIds) return 'same'
  // We cannot interpret extensions or carry another catalogue's ID to a different release.
  if (
    Object.keys(current).some((key) => !['$type', 'title', 'catalogueIds'].includes(key)) ||
    current.catalogueIds?.some((id) => !id.startsWith('musicbrainz.org:'))
  )
    return 'unsupported'
  return 'change'
}

export async function editTrack(
  save: Save,
  next: Track['release'],
  update: UpdateTrack,
  signal: AbortSignal,
) {
  const check = await checkSave('track', save, signal)
  if (check.outcome === 'conflict') return check
  if (check.value.$type !== collections.track.$type) throw new Error('Expected a track')
  const { release, ...track } = check.value
  if (releaseChange(release, next) !== 'change') throw new Error('Unsupported release change')
  const value = next ? { ...track, release: next } : track
  readSave('track', check.target.rkey, value)
  const edit = { ...check.target, value }
  const after = await readAfterWrite('track', () => update(edit, signal), signal)
  if (!after) return { outcome: 'uncertain' } as const
  const found = after.saves.find((item) => item.source?.uri === save.source?.uri)
  if (!found || found.source?.cid !== edit.cid) {
    const verified = found && lexEquals(found.value, edit.value)
    return { outcome: verified ? 'verified' : 'conflict', library: after } as const
  }
  return { outcome: 'uncertain' } as const
}
