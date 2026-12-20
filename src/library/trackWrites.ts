import { lexEquals } from '@atproto/lex'
import { pdsLibraryReader } from '../reader/pdsLibraryReader'
import { testAccount } from '../session/testAccount'
import { collections, type Save } from './library'

// A browsing index may lag behind writes. Always check the repository directly.
export async function loadTracksForWrite(signal: AbortSignal) {
  const library = await pdsLibraryReader.loadTracks(testAccount.did, signal)
  if (library.status !== 'complete') throw new Error('Incomplete track check')
  return library
}

export async function checkTrack(save: Save, signal: AbortSignal) {
  const { source, value, key } = save
  const did = testAccount.did
  if (
    !source?.cid ||
    source.uri !== 'at://' + did + '/' + key ||
    value.$type !== collections.track.$type ||
    !key.startsWith(value.$type + '/')
  )
    throw new Error('Invalid track address')
  const rkey = key.slice(value.$type.length + 1)
  collections.track.main.keySchema.parse(rkey)
  const library = await loadTracksForWrite(signal)
  const current = library.saves.find((item) => item.source?.uri === source.uri)
  if (current?.source?.cid !== source.cid || !lexEquals(current.value, value))
    return { outcome: 'conflict', library } as const
  return { outcome: 'ready', target: { rkey, cid: source.cid }, value } as const
}

export async function readAfterWrite(write: () => Promise<void>, signal: AbortSignal) {
  signal.throwIfAborted()
  // A lost response can still mean the change committed.
  await write().catch(() => undefined)
  const library = await pdsLibraryReader.loadTracks(testAccount.did, signal).catch(() => undefined)
  return library?.status === 'complete' ? library : undefined
}
