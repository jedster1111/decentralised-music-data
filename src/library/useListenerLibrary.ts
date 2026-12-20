import { useCallback, useContext, useEffect, useEffectEvent, useRef, useState } from 'react'
import { LibraryReaderContext } from '../LibraryReaderContext'
import { collections, type ManagedCollection } from './library'
import type { LibraryData, LibraryResult, CollectionResult } from './LibraryReader'
import type { LibraryWriters } from './LibraryWriter'
import { useLibraryWrites } from './useLibraryWrites'
import { withIndex, type CollectionRead } from './membership'

type Snapshot = { items: CollectionRead; revision: number }

function useCollection(kind: ManagedCollection, did: string) {
  const reader = useContext(LibraryReaderContext)
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [checking, setChecking] = useState<'checking' | 'failed'>()
  const refresh = useRef<AbortController | null>(null)
  const revision = useRef(0)

  useEffect(() => () => refresh.current?.abort(), [did])

  const accept = useCallback(
    (result: CollectionResult) => {
      revision.current++
      refresh.current?.abort()
      setChecking(undefined)
      setSnapshot({ items: withIndex(kind, result), revision: revision.current })
      return revision.current
    },
    [kind],
  )

  const refreshItems = useCallback(async () => {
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

  const items = snapshot?.items
  const listener = {
    kind,
    did,
    items,
    revision: snapshot?.revision,
    refreshItems,
    status: checking ?? items?.status ?? 'checking',
  }
  return { listener, beginLookup, accept }
}

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; identity: LibraryResult['identity']; warnings: string[] }

function libraryView(
  state: LoadState,
  collections: ReturnType<typeof useCollection>['listener'][],
) {
  if (state.status !== 'ready') return state
  const saves = collections.flatMap(({ items }) => items?.saves ?? [])
  const incomplete = collections
    .filter(({ items }) => items?.status === 'incomplete')
    .map(({ kind }) => kind + 's')
    .join(' and ')
  return { ...state, saves, incomplete: state.warnings.length ? undefined : incomplete }
}

export function useListenerLibrary(did: string, writers: LibraryWriters) {
  const reader = useContext(LibraryReaderContext)
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [request, setRequest] = useState(0)
  const track = useCollection('track', did)
  const release = useCollection('release', did)
  const artist = useCollection('artist', did)
  const writes = useLibraryWrites(writers)

  const beginLookup = useEffectEvent(() => [
    track.beginLookup(),
    release.beginLookup(),
    artist.beginLookup(),
  ])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const receivers = beginLookup()
    async function load() {
      try {
        const data = await reader.loadLibrary(did, signal)
        if (signal.aborted) return
        if (data.identity.did !== did) throw new Error('Library belongs to another account.')
        receivers.forEach((receive) => receive(data))
        setState({ status: 'ready', identity: data.identity, warnings: data.warnings })
      } catch (error) {
        if (signal.aborted) return
        setState({
          status: 'error',
          message: error instanceof Error ? error.message : String(error),
        })
      }
    }
    void load()
    return () => controller.abort()
  }, [did, reader, request])

  function refresh() {
    setState({ status: 'loading' })
    setRequest((current) => current + 1)
  }

  function managed({ listener, accept }: ReturnType<typeof useCollection>) {
    return { ...listener, ...writes(listener.kind, accept) }
  }
  const listener = { track: managed(track), release: managed(release), artist: managed(artist) }
  return { listener, state: libraryView(state, Object.values(listener)), refresh }
}
export type ListenerLibrary = ReturnType<typeof useListenerLibrary>['listener']
export type ListenerCollection = ListenerLibrary[ManagedCollection]
