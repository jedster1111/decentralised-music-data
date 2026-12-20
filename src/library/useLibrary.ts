import { useContext, useEffect, useRef, useState } from 'react'
import { LibraryReaderContext } from '../LibraryReaderContext'
import type { LibraryData } from './LibraryReader'
import { collections, type Save } from './library'

type LibraryState =
  | { status: 'loading' }
  | { status: 'ready'; data: LibraryData }
  | { status: 'error'; message: string }

export function useLibrary(examples: LibraryData) {
  const reader = useContext(LibraryReaderContext)
  const [state, setState] = useState<LibraryState>({ status: 'ready', data: examples })
  const request = useRef<AbortController | null>(null)

  useEffect(() => () => request.current?.abort(), [])

  function showExamples() {
    request.current?.abort()
    setState({ status: 'ready', data: examples })
  }

  async function load(input: string) {
    request.current?.abort()
    request.current = new AbortController()
    const { signal } = request.current
    setState({ status: 'loading' })
    try {
      const data = await reader.loadLibrary(input, signal)
      if (!signal.aborted) setState({ status: 'ready', data })
    } catch (error) {
      if (!signal.aborted) setState({ status: 'error', message: String(error) })
    }
  }

  function updateTracks(did: string, tracks: Save[]) {
    setState((current) => {
      if (current.status !== 'ready' || current.data.identity?.did !== did) return current
      const other = current.data.saves.filter(
        (save) => save.value.$type !== collections.track.$type,
      )
      return { ...current, data: { ...current.data, saves: [...other, ...tracks] } }
    })
  }

  return { state, load, showExamples, updateTracks }
}
