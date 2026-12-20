import { TID } from '@atproto/common-web'
import { musicBrainzCatalogueId } from '../library/catalogue'
import { useEffect, useState } from 'react'
import { resolveIdentity } from '../reader/identity'
import { collections, readSave, type Track, type Save } from '../library/library'
import { loadRepository } from '../reader/repository'

type Candidate = { id: string; value: Track }
type TrackIndex = ReadonlyMap<string, Save[]>
type CheckedLibrary =
  | { status: 'incomplete'; index: TrackIndex }
  | { status: 'complete'; index: TrackIndex; prepared?: PreparedTrack }

type LibraryState =
  | { status: 'signedOut' }
  | { status: 'checking'; candidate?: Candidate }
  | { status: 'failed' }
  | CheckedLibrary

async function checkTracks(
  did: string,
  signal: AbortSignal,
  candidate?: Candidate,
): Promise<CheckedLibrary> {
  const identity = await resolveIdentity(did, signal)
  signal.throwIfAborted()
  const { saves, warnings } = await loadRepository(identity, signal, 'track')
  signal.throwIfAborted()
  const index = indexTracks(saves)
  if (warnings.length) return { status: 'incomplete', index }
  if (!candidate || index.has(musicBrainzCatalogueId(candidate.id)))
    return { status: 'complete', index }
  return { status: 'complete', index, prepared: prepareSave(did, candidate) }
}

function indexTracks(saves: Save[]) {
  const index = new Map<string, Save[]>()
  for (const save of saves) {
    if (save.value.$type !== collections.track.$type) continue
    for (const id of save.value.catalogueIds ?? []) {
      const entries = index.get(id) ?? []
      if (!entries.includes(save)) entries.push(save)
      index.set(id, entries)
    }
  }

  return index
}

function prepareSave(did: string, candidate: Candidate) {
  const rkey = TID.nextStr()
  const { key, value } = readSave('track', rkey, {
    ...candidate.value,
    savedAt: new Date().toISOString(),
  })
  return { id: candidate.id, did, rkey, uri: 'at://' + did + '/' + key, value }
}

export type PreparedTrack = ReturnType<typeof prepareSave>

// TrackRows is keyed by account and mounted for one search. All rows share this check.
export function useTrackLibrary(did?: string) {
  const [state, setState] = useState<LibraryState>(
    did ? { status: 'checking' } : { status: 'signedOut' },
  )

  useEffect(() => {
    if (!did || state.status !== 'checking') return
    const controller = new AbortController()
    const { signal } = controller
    void checkTracks(did, signal, state.candidate).then(
      (result) => {
        if (!signal.aborted) setState(result)
      },
      () => {
        if (!signal.aborted) setState({ status: 'failed' })
      },
    )
    return () => controller.abort()
  }, [did, state])

  function refresh(candidate?: Candidate) {
    setState({ status: 'checking', candidate })
  }

  function discard() {
    if (state.status === 'complete' && state.prepared)
      setState({ status: 'complete', index: state.index })
    // Cancelling a pending preparation still requires a fresh membership check.
    if (state.status === 'checking' && state.candidate) refresh()
  }

  function statusFor(id: string) {
    const existing = 'index' in state ? state.index.get(musicBrainzCatalogueId(id)) : undefined
    const draft = state.status === 'complete' ? state.prepared : undefined
    const prepared = draft?.id === id ? draft : undefined
    const canPrepare = state.status === 'complete' && !existing && !prepared
    return { existing, prepared, canPrepare }
  }

  return { status: state.status, refresh, discard, statusFor }
}
