import { lexEquals } from '@atproto/lex'
import { collections, readSave, type Save, type Track } from '../library/library'
import { testAccount } from '../session/testAccount'
import { readTracks } from './publishTrack'

type Edit = { rkey: string; cid: string; value: Track }
export type UpdateTrack = (edit: Edit, signal: AbortSignal) => Promise<Response>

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

function prepareEdit(save: Save, next: Track['release']): Edit {
  const { source, value, key } = save
  if (
    !source?.cid ||
    source.uri !== 'at://' + testAccount.did + '/' + key ||
    value.$type !== collections.track.$type ||
    !key.startsWith(value.$type + '/')
  )
    throw new Error('Invalid track address')
  const rkey = key.slice(value.$type.length + 1)
  const { release, ...track } = value
  if (releaseChange(release, next) !== 'change') throw new Error('Unsupported release change')
  const record = next ? { ...track, release: next } : track
  readSave('track', rkey, record)
  return { rkey, cid: source.cid, value: record }
}

export async function editTrack(
  save: Save,
  next: Track['release'],
  update: UpdateTrack,
  signal: AbortSignal,
) {
  const did = testAccount.did
  const before = await readTracks(did, signal)
  if (before.status !== 'complete') throw new Error('Incomplete track check')
  const current = before.saves.find((item) => item.source?.uri === save.source?.uri)
  if (!current || current.source?.cid !== save.source?.cid || !lexEquals(current.value, save.value))
    return { outcome: 'conflict', library: before } as const

  const edit = prepareEdit(current, next)
  signal.throwIfAborted()
  await update(edit, signal).catch(() => undefined)
  return verifyEdit(current, edit, signal)
}

async function verifyEdit(current: Save, edit: Edit, signal: AbortSignal) {
  const after = await readTracks(testAccount.did, signal).catch(() => undefined)
  if (after?.status !== 'complete') return { outcome: 'uncertain' } as const
  const found = after.saves.find((item) => item.source?.uri === current.source?.uri)
  if (!found || found.source?.cid !== edit.cid) {
    const verified = found && lexEquals(found.value, edit.value)
    return { outcome: verified ? 'verified' : 'conflict', library: after } as const
  }
  return { outcome: 'uncertain' } as const
}
