import { useContext, useEffect, useRef, useState } from 'react'
import { LibraryReaderContext } from '../LibraryReaderContext'
import type { LibraryData } from './LibraryReader'
import { collections, type Save } from './library'
import type { TrackWriters } from './TrackWriter'
import { useListenerLibrary } from './useListenerLibrary'

type LibraryState =
  | { status: 'loading' }
  | { status: 'ready'; data: LibraryData; incompleteTracks?: boolean }
  | { status: 'error'; message: string }

type Snapshot = ReturnType<typeof useListenerLibrary>['snapshot']
type View = LibraryState | { status: 'listener'; data: LibraryData }
const isTrack = (save: Save) => save.value.$type === collections.track.$type

// A public view can stay open after sign-out. Only overlay tracks for the same owner.
function viewedLibrary(view: View, snapshot?: Snapshot): LibraryState {
  if (view.status !== 'listener') return view
  const { data } = view
  const tracks = snapshot && data.identity?.did === snapshot.did ? snapshot.tracks.saves : []
  const incompleteTracks = snapshot?.tracks.status === 'incomplete' && !data.warnings.length
  return { status: 'ready', incompleteTracks, data: { ...data, saves: [...data.saves, ...tracks] } }
}

export function useLibrary(examples: LibraryData, did?: string, writers: TrackWriters = {}) {
  const reader = useContext(LibraryReaderContext)
  const [view, setView] = useState<View>({ status: 'ready', data: examples })
  const request = useRef<AbortController | null>(null)
  const { listener, snapshot, beginLookup } = useListenerLibrary(did, writers)
  useEffect(() => () => request.current?.abort(), [])

  function showExamples() {
    request.current?.abort()
    setView({ status: 'ready', data: examples })
  }

  async function load(input: string) {
    request.current?.abort()
    request.current = new AbortController()
    const { signal } = request.current
    const receiveTracks = beginLookup()
    setView({ status: 'loading' })
    try {
      const data = await reader.loadLibrary(input, signal)
      if (signal.aborted) return
      if (data.identity.did === did) {
        receiveTracks({
          saves: data.saves.filter(isTrack),
          status: data.warnings.length ? 'incomplete' : 'complete',
        })
        setView({
          status: 'listener',
          data: { ...data, saves: data.saves.filter((save) => !isTrack(save)) },
        })
      } else {
        setView({ status: 'ready', data })
      }
    } catch (error) {
      if (!signal.aborted) setView({ status: 'error', message: String(error) })
    }
  }

  return { state: viewedLibrary(view, snapshot), load, showExamples, listener }
}
