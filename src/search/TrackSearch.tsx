import type { RemovalResult } from '../library/useRemoval'
import type { Save } from '../library/library'
import type { CreateTrack } from './publishTrack'
import type { UpdateTrack } from './editTrack'
import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { searchRecordings, type SearchResults } from './searchRecordings'
import { ResultList, type Order } from './ResultList'
import { useCooldown } from './useCooldown'

export type SearchAccount = {
  did?: string
  afterRemoval?: RemovalResult
  removing?: boolean
  onPublishingChange?: (busy: boolean) => void
  onTracksRead?: (did: string, saves: Save[]) => void
  createTrack?: CreateTrack
  updateTrack?: UpdateTrack
}

function searchLabel(busy: boolean, seconds: number) {
  if (busy) return 'Searching…'
  return seconds ? 'Search in ' + seconds + 's' : 'Search MusicBrainz'
}

type SearchState =
  | { status: 'idle' }
  | { status: 'searching' }
  | { status: 'failed'; message: string }
  | { status: 'ready'; results: SearchResults }

export function TrackSearch(account: SearchAccount) {
  const [search, setSearch] = useState<SearchState>({ status: 'idle' })
  const [order, setOrder] = useState<Order>('suggested')
  const [publishing, setPublishing] = useState(false)
  const busy = search.status === 'searching'
  const { seconds, startCooldown } = useCooldown()
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (publishing || pending.current || seconds) return
    const fields = new FormData(event.currentTarget)
    const title = String(fields.get('title')).trim()
    if (!title) return setSearch({ status: 'failed', message: 'Enter a track title.' })
    const controller = new AbortController()
    pending.current = controller
    setSearch({ status: 'searching' })
    try {
      const response = await searchRecordings(
        title,
        String(fields.get('artist')).trim(),
        controller.signal,
      )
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
  return (
    <details className="catalogue">
      <summary>
        <strong className="title">Find a track</strong> <small>MusicBrainz</small>
      </summary>
      <div>
        <form onSubmit={submit}>
          <label>
            Title
            <input name="title" required maxLength={200} disabled={busy} />
          </label>
          <label>
            Artist (optional)
            <input name="artist" maxLength={200} disabled={busy} />
          </label>
          <button disabled={publishing || busy || seconds > 0}>{searchLabel(busy, seconds)}</button>
        </form>
        <small>
          Search covers tracks on official releases, including live albums. Only submitted searches
          go to MusicBrainz. Previewing a record publishes nothing.
        </small>

        {account.createTrack && search.status === 'ready' && (
          <p>Adding a track makes it and its save date public on your test account.</p>
        )}
        {account.updateTrack && search.status === 'ready' && (
          <p>
            Choose a different release to see the public change button. Only the track’s release
            changes.
          </p>
        )}

        {search.status === 'failed' && search.message && <p role="alert">{search.message}</p>}
        {search.status === 'ready' && (
          <ResultList
            setPublishing={(busy) => {
              setPublishing(busy)
              account.onPublishingChange?.(busy)
            }}
            {...account}
            results={search.results}
            order={order}
            setOrder={setOrder}
          />
        )}
      </div>
    </details>
  )
}
