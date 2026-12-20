import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { LibraryReaderContext } from '../LibraryReaderContext'
import { collections, type ManagedCollection } from './library'
import type { LibraryData, CollectionResult } from './LibraryReader'
import type { LibraryWriters } from './LibraryWriter'
import { useLibraryWrites } from './useLibraryWrites'
import { withIndex, type CollectionRead } from './membership'

type Snapshot = { kind: ManagedCollection; did: string; items: CollectionRead; revision: number }

function useCollection(kind: ManagedCollection, did?: string) {
  const reader = useContext(LibraryReaderContext)
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [checking, setChecking] = useState<'checking' | 'failed'>()
  const refresh = useRef<AbortController | null>(null)
  const revision = useRef(0)

  useEffect(() => () => refresh.current?.abort(), [did])

  const accept = useCallback(
    (result: CollectionResult) => {
      if (!did) return revision.current
      revision.current++
      refresh.current?.abort()
      setChecking(undefined)
      setSnapshot({ kind, did, items: withIndex(kind, result), revision: revision.current })
      return revision.current
    },
    [did, kind],
  )

  const refreshItems = useCallback(async () => {
    if (!did) return
    refresh.current?.abort()
    const controller = new AbortController()
    refresh.current = controller
    setChecking('checking')
    try {
      const result = await reader.loadCollection(did, kind, controller.signal)
      if (!controller.signal.aborted) accept(result)
    } catch {
      if (!controller.signal.aborted) setChecking('failed')
    }
  }, [did, reader, accept, kind])

  // A full lookup reads each collection. Don't let it undo a more recent refresh or write.
  function beginLookup() {
    const started = revision.current
    return ({ saves, warnings }: LibraryData) => {
      if (started !== revision.current) return
      accept({
        saves: saves.filter((save) => save.value.$type === collections[kind].$type),
        status: warnings.length ? 'incomplete' : 'complete',
      })
    }
  }

  const items = snapshot?.did === did ? snapshot?.items : undefined
  const listener = {
    kind,
    did,
    items,
    revision: snapshot?.revision,
    refreshItems,
    status: did ? (checking ?? items?.status ?? 'checking') : 'signedOut',
  }
  return { listener, snapshot, beginLookup, accept }
}

export function useListenerLibrary(did?: string, writers: LibraryWriters = {}) {
  const track = useCollection('track', did)
  const release = useCollection('release', did)
  const artist = useCollection('artist', did)
  const all = [track, release, artist]
  const writes = useLibraryWrites(did ? writers : {})

  function beginLookup() {
    const receivers = all.map((collection) => collection.beginLookup())
    return (data: LibraryData) => receivers.forEach((receive) => receive(data))
  }

  function managed({ listener, accept }: ReturnType<typeof useCollection>) {
    return { ...listener, ...writes(listener.kind, accept) }
  }
  return {
    listener: {
      track: managed(track),
      release: managed(release),
      artist: managed(artist),
    },
    snapshots: all.map((collection) => collection.snapshot),
    beginLookup,
  }
}
export type ListenerLibrary = ReturnType<typeof useListenerLibrary>['listener']
export type ListenerCollection = ListenerLibrary[ManagedCollection]
