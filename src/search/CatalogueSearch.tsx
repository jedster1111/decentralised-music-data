import type { ManagedCollection } from '../library/library'
import type { Library } from '../library/useLibrary'
import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { searchCatalogue, type SearchResults } from './searchCatalogue'
import { ResultList, type Order } from './ResultList'
import { useCooldown } from './useCooldown'

const mode = import.meta.env.MODE
const local = import.meta.env.DEV && mode !== 'live' && mode !== 'record'
const source = local
  ? 'Local MusicBrainz samples'
  : mode === 'record'
    ? 'MusicBrainz · recording responses'
    : 'MusicBrainz'

const hints = {
  artist:
    'Search for an artist or group by name. Credits on tracks and releases don’t count as artist saves.',
  track: 'Search covers tracks on official releases, including live albums.',
  release:
    'Search covers albums, EPs and singles with an official release. Saving a release leaves its tracks and artists unchanged.',
}

function missingQuery(kind: ManagedCollection, title: string, artist: string) {
  if (kind === 'artist') return artist ? '' : 'Enter an artist name.'
  if (title || (local && artist)) return ''
  return local ? 'Enter a title or artist.' : 'Enter a ' + kind + ' title.'
}

function SearchHelp({ kind }: { kind: ManagedCollection }) {
  return (
    <small>
      {local ? (
        <>
          {kind === 'artist' ? hints.artist : 'Search local samples by title or artist.'} Try
          Radiohead or Queen. Library changes are public.
        </>
      ) : (
        <>
          {hints[kind]} Only submitted searches go to MusicBrainz. Previewing a record publishes
          nothing.
          {mode === 'record' && ' Successful responses are saved on this computer.'}
        </>
      )}
    </small>
  )
}

function SearchFields({ kind, busy }: { kind: ManagedCollection; busy: boolean }) {
  return (
    <>
      {kind !== 'artist' && (
        <label>
          Title
          <input name="title" required={!local} maxLength={200} disabled={busy} />
        </label>
      )}
      <label>
        {kind === 'artist' ? 'Artist name' : 'Artist (optional)'}
        <input name="artist" required={kind === 'artist'} maxLength={200} disabled={busy} />
      </label>
    </>
  )
}

function searchLabel(busy: boolean, seconds: number) {
  if (busy) return 'Searching…'
  return seconds ? 'Search in ' + seconds + 's' : 'Search MusicBrainz'
}

function SearchForm({
  kind,
  busy,
  publishing,
  seconds,
  onKindChange,
  onSearch,
}: {
  kind: ManagedCollection
  busy: boolean
  publishing: boolean
  seconds: number
  onKindChange: (kind: ManagedCollection) => void
  onSearch: (title: string, artist: string) => void
}) {
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const title = String(fields.get('title') ?? '').trim()
    const artist = String(fields.get('artist')).trim()
    onSearch(title, artist)
  }

  return (
    <>
      <form onSubmit={submit}>
        <label>
          Find
          <select
            value={kind}
            disabled={busy || publishing}
            onChange={(event) => onKindChange(event.target.value as ManagedCollection)}
          >
            <option value="track">Track</option>
            <option value="release">Release</option>
            <option value="artist">Artist</option>
          </select>
        </label>
        <SearchFields kind={kind} busy={busy} />
        <button disabled={publishing || busy || seconds > 0}>{searchLabel(busy, seconds)}</button>
      </form>
      <SearchHelp kind={kind} />
    </>
  )
}

type SearchState =
  | { status: 'idle' }
  | { status: 'searching' }
  | { status: 'failed'; message: string }
  | { status: 'ready'; results: SearchResults }

export function CatalogueSearch({ library }: { library: Library }) {
  const [kind, setKind] = useState<ManagedCollection>('track')
  const { addSave, changeRelease } = library.actionsFor(kind)
  const [search, setSearch] = useState<SearchState>({ status: 'idle' })
  const [order, setOrder] = useState<Order>('suggested')
  const publishing = !!library.writing
  const { seconds, startCooldown } = useCooldown()
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])

  function changeKind(next: ManagedCollection) {
    setKind(next)
    setSearch({ status: 'idle' })
  }

  async function submit(title: string, artist: string) {
    if (publishing || pending.current || seconds) return
    const message = missingQuery(kind, title, artist)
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
  return (
    <details className="catalogue">
      <summary>
        <strong className="title">Find a track, release or artist</strong> <small>{source}</small>
      </summary>
      <div>
        <SearchForm
          kind={kind}
          busy={search.status === 'searching'}
          publishing={publishing}
          seconds={seconds}
          onKindChange={changeKind}
          onSearch={submit}
        />

        {addSave && search.status === 'ready' && (
          <p>
            Adding {kind === 'artist' ? 'an artist' : 'a ' + kind} makes it and its save date public
            on your test account.
          </p>
        )}
        {changeRelease && search.status === 'ready' && (
          <p>
            Choose a different release to see the public change button. Only the track’s release
            changes.
          </p>
        )}

        {search.status === 'failed' && search.message && <p role="alert">{search.message}</p>}
        {search.status === 'ready' && (
          <ResultList
            kind={kind}
            library={library}
            results={search.results}
            order={order}
            setOrder={setOrder}
          />
        )}
      </div>
    </details>
  )
}
