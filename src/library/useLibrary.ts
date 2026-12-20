import { useContext, useEffect, useRef, useState } from 'react'
import { LibraryReaderContext } from '../LibraryReaderContext'
import type { LibraryData } from './LibraryReader'
import { collections } from './library'
import type { LibraryWriters } from './LibraryWriter'
import { useListenerLibrary } from './useListenerLibrary'

type LibraryState =
  | { status: 'loading' }
  | { status: 'ready'; data: LibraryData; incomplete?: string }
  | { status: 'error'; message: string }

type View = LibraryState | { status: 'listener'; data: LibraryData }

// Keep the public view visible after sign-out, including any verified changes.
function viewedLibrary(
  view: View,
  snapshots: ReturnType<typeof useListenerLibrary>['snapshots'],
): LibraryState {
  if (view.status !== 'listener') return view
  const { data } = view
  const current = snapshots
    .filter((snapshot) => snapshot !== undefined)
    .filter((snapshot) => snapshot.did === data.identity?.did)
  const incomplete = current
    .filter((snapshot) => snapshot.items.status === 'incomplete')
    .map((snapshot) => snapshot.kind + 's')
    .join(' and ')
  const saves = [...data.saves, ...current.flatMap((snapshot) => snapshot.items.saves)]
  return {
    status: 'ready',
    data: { ...data, saves },
    incomplete: data.warnings.length ? undefined : incomplete,
  }
}

export function useLibrary(examples: LibraryData, did?: string, writers: LibraryWriters = {}) {
  const reader = useContext(LibraryReaderContext)
  const [view, setView] = useState<View>({ status: 'ready', data: examples })
  const request = useRef<AbortController | null>(null)
  const { listener, snapshots, beginLookup } = useListenerLibrary(did, writers)
  useEffect(() => () => request.current?.abort(), [])

  function showExamples() {
    request.current?.abort()
    setView({ status: 'ready', data: examples })
  }

  async function load(input: string) {
    request.current?.abort()
    request.current = new AbortController()
    const { signal } = request.current
    const receiveLookup = beginLookup()
    setView({ status: 'loading' })
    try {
      const data = await reader.loadLibrary(input, signal)
      if (signal.aborted) return
      if (data.identity.did === did) {
        receiveLookup(data)
        setView({
          status: 'listener',
          data: {
            ...data,
            saves: data.saves.filter((save) => save.value.$type === collections.artist.$type),
          },
        })
      } else {
        setView({ status: 'ready', data })
      }
    } catch (error) {
      if (!signal.aborted) setView({ status: 'error', message: String(error) })
    }
  }

  return { state: viewedLibrary(view, snapshots), load, showExamples, listener }
}
