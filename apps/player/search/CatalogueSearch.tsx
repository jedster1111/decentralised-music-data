import type { ManagedCollection } from '../library/library'
import type { Library } from '../library/useLibrary'
import { useState, type SubmitEvent } from 'react'
import { ResultList, type Order } from './ResultList'
import { useCatalogueSearch } from './useCatalogueSearch'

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

export function CatalogueSearch({ library }: { library: Library }) {
  const [order, setOrder] = useState<Order>('suggested')
  const publishing = !!library.writing
  const { kind, changeKind, search, seconds, submit } = useCatalogueSearch({ local, publishing })
  const { addSave, changeRelease } = library.actionsFor(kind)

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
