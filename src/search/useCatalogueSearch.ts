import { useEffect, useRef, useState } from 'react'
import type { ManagedCollection } from '../library/library'
import { searchCatalogue, type SearchResults } from './searchCatalogue'
import { useCooldown } from './useCooldown'

type SearchState =
  | { status: 'idle' }
  | { status: 'searching' }
  | { status: 'failed'; message: string }
  | { status: 'ready'; results: SearchResults }

function missingQuery(kind: ManagedCollection, title: string, artist: string, local: boolean) {
  if (kind === 'artist') return artist ? '' : 'Enter an artist name.'
  if (title || (local && artist)) return ''
  return local ? 'Enter a title or artist.' : 'Enter a ' + kind + ' title.'
}

export function useCatalogueSearch({ local, publishing }: { local: boolean; publishing: boolean }) {
  const [kind, setKind] = useState<ManagedCollection>('track')
  const [search, setSearch] = useState<SearchState>({ status: 'idle' })
  const { seconds, startCooldown } = useCooldown()
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])

  function changeKind(next: ManagedCollection) {
    setKind(next)
    setSearch({ status: 'idle' })
  }

  async function submit(title: string, artist: string) {
    if (publishing || pending.current || seconds) return
    const message = missingQuery(kind, title, artist, local)
    if (message) return setSearch({ status: 'failed', message })
    const controller = new AbortController()
    pending.current = controller
    setSearch({ status: 'searching' })
    try {
      const response = await searchCatalogue(kind, title, artist, controller.signal)
      if (controller.signal.aborted) return
      startCooldown(response.cooldown)
      if ('error' in response) setSearch({ status: 'failed', message: response.error })
      else setSearch({ status: 'ready', results: response.results })
    } catch (reason) {
      if (controller.signal.aborted) return
      const message = reason instanceof Error ? reason.message : 'Search failed.'
      setSearch({ status: 'failed', message })
    } finally {
      pending.current = null
    }
  }

  return { kind, changeKind, search, seconds, submit }
}
