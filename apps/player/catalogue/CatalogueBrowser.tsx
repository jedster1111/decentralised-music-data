import { useEffect, useRef, useState } from 'react'
import { isPublisherRecording, publisher } from '../../../shared/catalogue'
import { formatCredits } from '../../../shared/credits'
import type { Library } from '../library/useLibrary'
import { useSearchLibrary } from '../search/useSearchLibrary'
import { artistReleases, releaseDetails, searchArtists, type Edition } from './catalogueApi'
import { SaveTrack, type TrackLibrary } from './SaveTrack'
import { catalogueTrack } from './trackFromSingle'

type Read<T> = (base: string, id: string, signal: AbortSignal) => Promise<T>

// Each selection owns the next column. Changing it also discards any deeper selections.
function useLookup<T>(base: string, read: Read<T>) {
  const active = useRef<AbortController | null>(null)
  const [result, setResult] = useState<{ id: string; data?: T; failed?: boolean }>()
  useEffect(() => () => active.current?.abort(), [])

  async function select(id: string) {
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    setResult({ id })
    try {
      const data = await read(base, id, controller.signal)
      if (!controller.signal.aborted) setResult({ id, data })
    } catch {
      if (!controller.signal.aborted) setResult({ id, failed: true })
    }
  }

  const status =
    result &&
    !result.data &&
    (result.failed ? (
      <p role="alert">
        Couldn’t read Catalogue.{' '}
        <button type="button" onClick={() => void select(result.id)}>
          Retry
        </button>
      </p>
    ) : (
      <p role="status">Reading Catalogue…</p>
    ))
  return { ...result, status, select }
}

export function CatalogueBrowser({ base, library }: { base: string; library: Library }) {
  const catalogue = useSearchLibrary(library, 'track')
  const [query, setQuery] = useState('')
  const search = useLookup(base, searchArtists)
  return (
    <section aria-label="Artist catalogue">
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (query.trim()) void search.select(query.trim())
        }}
      >
        <label>
          ATProto artist name
          <input
            type="search"
            placeholder="Try tide"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <button disabled={!query.trim()}>Search Catalogue</button>
      </form>
      <small>
        Browse indexed publishers. Saving and playback are limited to @{publisher.handle}.
      </small>
      {search.status}
      {search.data?.length === 0 && (
        <p role="status">No artists found for “{search.id}” in this index.</p>
      )}
      {!!search.data?.length && (
        <div className="catalogue-browser">
          <Artists key={search.id} base={base} artists={search.data} catalogue={catalogue} />
        </div>
      )}
    </section>
  )
}

type BrowserProps = { base: string; catalogue: TrackLibrary }

function Artists({
  base,
  artists,
  catalogue,
}: BrowserProps & {
  artists: Awaited<ReturnType<typeof searchArtists>>
}) {
  const releases = useLookup(base, artistReleases)
  const selected = releases.id
  return (
    <>
      <div>
        <h2>Publishers</h2>
        {artists.map(({ name, did }) => (
          <button
            type="button"
            key={did}
            aria-pressed={selected === did}
            onClick={() => void releases.select(did)}
          >
            <strong>{name}</strong>
            <code>{did}</code>
          </button>
        ))}
        {releases.status}
      </div>
      {releases.data && selected && (
        <Releases
          key={selected}
          base={base}
          releases={releases.data}
          catalogue={catalogue}
          refresh={() => void releases.select(selected)}
        />
      )}
    </>
  )
}

function Releases({
  base,
  releases,
  catalogue,
  refresh,
}: BrowserProps & {
  releases: Awaited<ReturnType<typeof artistReleases>>
  refresh: () => void
}) {
  const edition = useLookup(base, releaseDetails)
  return (
    <>
      <div>
        <h2>Releases</h2>
        {!releases.length && <p>No indexed releases.</p>}
        {releases.map(({ title, uri }) => (
          <button
            type="button"
            key={uri}
            aria-pressed={edition.id === uri}
            onClick={() => void edition.select(uri)}
          >
            <strong>{title}</strong>
            <code>{uri}</code>
          </button>
        ))}
        <button type="button" onClick={refresh}>
          Refresh releases
        </button>
        {edition.status}
      </div>
      {edition.data && <Tracklist edition={edition.data} catalogue={catalogue} />}
    </>
  )
}

function Tracklist({ edition, catalogue }: { edition: Edition; catalogue: TrackLibrary }) {
  return (
    <div>
      <h2>{edition.title}</h2>
      <small>Published by {edition.publisher.name ?? edition.publisher.did}</small>
      <p>Release credit · {formatCredits(edition.artistCredits ?? undefined) ?? 'Unavailable'}</p>
      {edition.tracks.map(({ position, uri, recording }) => (
        <article key={position}>
          <strong>
            {position}. {recording?.title ?? 'Recording unavailable'}
          </strong>
          {recording && (
            <div className="track-details">
              {formatCredits(recording.artistCredits ?? undefined) ??
                'Recording credit unavailable'}
            </div>
          )}
          <code>{uri}</code>
          {recording?.artistCredits &&
            edition.publisher.did === publisher.did &&
            isPublisherRecording(uri) && (
              <SaveTrack
                catalogue={catalogue}
                {...catalogueTrack(uri, recording.title, edition.title, recording.artistCredits)}
              />
            )}
        </article>
      ))}
    </div>
  )
}
