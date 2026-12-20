import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { LibraryReaderContext } from '../LibraryReaderContext'
import type { TrackResult } from './LibraryReader'
import type { TrackWriters } from './TrackWriter'
import { useTrackWrites } from './useTrackWrites'
import { withTrackIndex, type TrackRead } from './trackMembership'

type Snapshot = { did: string; tracks: TrackRead; revision: number }

export function useListenerLibrary(did?: string, writers: TrackWriters = {}) {
  const reader = useContext(LibraryReaderContext)
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [checking, setChecking] = useState<'checking' | 'failed'>()
  const refresh = useRef<AbortController | null>(null)
  const revision = useRef(0)

  useEffect(() => () => refresh.current?.abort(), [did])

  const accept = useCallback(
    (result: TrackResult) => {
      if (!did) return revision.current
      revision.current++
      refresh.current?.abort()
      setChecking(undefined)
      setSnapshot({ did, tracks: withTrackIndex(result), revision: revision.current })
      return revision.current
    },
    [did],
  )

  const refreshTracks = useCallback(async () => {
    if (!did) return
    refresh.current?.abort()
    const controller = new AbortController()
    refresh.current = controller
    setChecking('checking')
    try {
      const result = await reader.loadTracks(did, controller.signal)
      if (!controller.signal.aborted) accept(result)
    } catch {
      if (!controller.signal.aborted) setChecking('failed')
    }
  }, [did, reader, accept])

  // A full lookup also reads tracks. Don't let it undo a more recent refresh or write.
  function beginLookup() {
    const started = revision.current
    return (result: TrackResult) => {
      if (started === revision.current) accept(result)
    }
  }

  const writes = useTrackWrites(did ? writers : {}, accept)
  const tracks = snapshot?.did === did ? snapshot?.tracks : undefined
  const listener = {
    did,
    tracks,
    revision: snapshot?.revision,
    refreshTracks,
    status: did ? (checking ?? tracks?.status ?? 'checking') : 'signedOut',
    ...writes,
  }
  return { listener, snapshot, beginLookup }
}

export type ListenerLibrary = ReturnType<typeof useListenerLibrary>['listener']
