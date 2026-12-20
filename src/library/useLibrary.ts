import { useEffect, useRef, useState } from 'react'
import { resolveIdentity, type Identity } from '../reader/identity'
import { collections, type Save } from './library'
import { loadRepository } from '../reader/repository'

export type LibraryData = { saves: Save[]; identity?: Identity; warnings: string[] }

type LibraryState =
  | { status: 'loading' }
  | { status: 'ready'; data: LibraryData }
  | { status: 'error'; message: string }

export function useLibrary(examples: LibraryData) {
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
      const identity = await resolveIdentity(input, signal)
      if (signal.aborted) return
      const result = await loadRepository(identity, signal)
      if (!signal.aborted) setState({ status: 'ready', data: { ...result, identity } })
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
