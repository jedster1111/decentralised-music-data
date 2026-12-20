import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { searchRecordings } from './musicbrainz'
import { musicBrainzCatalogueId } from './catalogue'
import { collections, formatCredits, formatDuration } from './library'
import { LibraryLabel } from './LibraryView'
import { useTrackLibrary, type Match } from './useTrackLibrary'
import { testAccount } from './testAccount'

const pageSize = 10

type Account = { did?: string; canCreate?: boolean }

export function TrackSearch({ did, canCreate }: Account) {
  const [results, setResults] = useState<Awaited<ReturnType<typeof searchRecordings>>['results']>()
  const [order, setOrder] = useState('suggested')
  const [limit, setLimit] = useState(pageSize)
  const matches = (order === 'suggested' ? results?.suggested : results?.matches) ?? []
  const visible = matches.slice(0, limit)
  const [seconds, setSeconds] = useState(0)
  const deadline = useRef(0)
  const countingDown = seconds > 0
  useEffect(() => {
    if (!countingDown) return
    const timer = window.setInterval(() => {
      setSeconds(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [countingDown])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState('')
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])

  function changeOrder(next: string) {
    const sorted = next === 'suggested' ? results?.suggested : results?.matches
    const position = sorted?.findIndex((match) => match.id === selected) ?? -1
    if (position >= limit) setLimit((Math.floor(position / pageSize) + 1) * pageSize)
    setOrder(next)
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current || seconds) return
    const fields = new FormData(event.currentTarget)
    const title = String(fields.get('title')).trim()
    setResults(undefined)
    setLimit(pageSize)
    setSelected('')
    if (!title) return setError('Enter a track title.')
    setError('')
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    try {
      const response = await searchRecordings(
        title,
        String(fields.get('artist')).trim(),
        controller.signal,
      )
      if (controller.signal.aborted) return
      deadline.current = Date.now() + response.cooldown * 1000
      setSeconds(response.cooldown)
      if (response.error) setError(response.error)
      else setResults(response.results)
    } catch (reason) {
      if (!controller.signal.aborted)
        setError(reason instanceof Error ? reason.message : 'Search failed.')
    } finally {
      pending.current = null
      if (!controller.signal.aborted) setBusy(false)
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
          <button disabled={busy || countingDown}>
            {busy ? 'Searching…' : seconds ? 'Search in ' + seconds + 's' : 'Search MusicBrainz'}
          </button>
        </form>
        <small>
          Search covers tracks on official releases, including live albums. Only submitted searches
          go to MusicBrainz. Previewing a record publishes nothing.
        </small>
        {error && <p role="alert">{error}</p>}
        {results && (
          <>
            <div className="result-order">
              <p role="status">
                {results.matches.length
                  ? 'Showing ' +
                    visible.length +
                    (results.total > visible.length ? ' of ' + results.total : '') +
                    (results.total === 1 ? ' match' : ' matches') +
                    '.'
                  : results.skipped
                    ? 'No readable tracks.'
                    : 'No tracks found.'}
                {results.skipped > 0 && ' Skipped ' + results.skipped + ' invalid results.'}
                {results.total > matches.length + results.skipped &&
                  ' Only the first ' + (matches.length + results.skipped) + ' were retrieved.'}
              </p>
              {results.matches.length > 1 && (
                <label>
                  Order
                  <select value={order} onChange={(event) => changeOrder(event.target.value)}>
                    <option value="suggested">Suggested</option>
                    <option value="original">MusicBrainz</option>
                  </select>
                </label>
              )}
            </div>
            {order === 'suggested' && results.matches.length > 1 && (
              <small className="ranking-note">
                Favours exact matches and tracks on official albums and singles. Live versions,
                remixes and videos usually appear lower.
              </small>
            )}
            {visible.length > 0 && (
              <TrackRows
                key={did ? did + String(!!canCreate) : 'anonymous'}
                did={did}
                canCreate={canCreate}
                visible={visible}
                selected={selected}
                setSelected={setSelected}
              />
            )}
            {visible.length < matches.length && (
              <button type="button" onClick={() => setLimit((current) => current + pageSize)}>
                Show more
              </button>
            )}
          </>
        )}
      </div>
    </details>
  )
}

export function TrackRows({
  did,
  canCreate,
  visible,
  selected,
  setSelected,
  offline = false,
}: Account & {
  visible: Match[]
  selected: string
  setSelected: (id: string) => void
  offline?: boolean
}) {
  const { result, refresh, discard } = useTrackLibrary(did)
  const [choices, setChoices] = useState<Record<string, number>>({})
  return (
    <>
      {did && result === undefined && <p role="status">Checking your tracks…</p>}
      {did && (result === null || result?.incomplete) && (
        <p role="alert">
          {result ? 'Some tracks could not be checked.' : 'Couldn’t check your tracks.'} Preparation
          paused.{' '}
          <button type="button" onClick={() => refresh()}>
            Retry check
          </button>
        </p>
      )}
      {visible.map((match) => {
        const { id, year, options, appearances } = match
        const choice = choices[id] ?? 0
        const value = { ...match.value }
        if (choice < 0) delete value.release
        else if (options[choice]) value.release = options[choice].context
        if (offline)
          return (
            <article key={id}>
              <LibraryLabel value={value} />
            </article>
          )
        const duration = formatDuration(value.durationMs)
        const existing = result?.index.get(musicBrainzCatalogueId(id))
        const prepared = result?.prepared?.id === id ? result.prepared : undefined
        return (
          <article key={id}>
            <div className="match">
              <div>
                <strong>{value.title}</strong> ·{' '}
                {formatCredits(value.artistCredits) ?? 'Unknown artist'}
                {value.version && <div className="version">{value.version}</div>}
                {options.length > 0 && (
                  <div className="appearance">
                    <label>
                      Release
                      <select
                        value={choice}
                        disabled={!!prepared || (!!did && result === undefined)}
                        onChange={(event) =>
                          setChoices({ ...choices, [id]: Number(event.target.value) })
                        }
                      >
                        {options.map(({ label }, index) => (
                          <option key={index} value={index}>
                            {label}
                          </option>
                        ))}
                        <option value={-1}>No release</option>
                      </select>
                    </label>
                    {appearances > 1 && (
                      <small>On {appearances} official album or single editions</small>
                    )}
                  </div>
                )}
              </div>
              <div className="facts">
                {year && (
                  <span>
                    First released <b>{year}</b>
                  </span>
                )}
                {duration && <b aria-label={'Duration ' + duration}>{duration}</b>}
              </div>
            </div>
            <button
              type="button"
              aria-expanded={selected === id}
              onClick={() => {
                discard()
                setSelected(selected === id ? '' : id)
              }}
            >
              {selected === id ? 'Hide preview' : 'Preview save'}
            </button>
            {existing ? (
              <strong className="membership">✓ In library</strong>
            ) : (
              canCreate &&
              result &&
              !result.incomplete &&
              !prepared && (
                <button
                  type="button"
                  onClick={() => {
                    setSelected(id)
                    refresh({ ...match, value })
                  }}
                >
                  Prepare save
                </button>
              )
            )}
            <a href={'https://musicbrainz.org/recording/' + id} target="_blank" rel="noreferrer">
              MusicBrainz ↗
            </a>
            {prepared && (
              <section className="prepared" aria-label="Prepared track save">
                <strong>Prepared save · Nothing published</strong>
                <p>
                  No exact track match in @{testAccount.handle}’s library. Publishing would make
                  this record and its date public.
                </p>
                <dl>
                  <dt>Repository</dt>
                  <dd>{prepared.did}</dd>
                  <dt>Collection</dt>
                  <dd>{prepared.value.$type}</dd>
                  <dt>Record key</dt>
                  <dd>{prepared.rkey}</dd>
                  <dt>Proposed date</dt>
                  <dd>{prepared.value.savedAt}</dd>
                  <dt>AT URI</dt>
                  <dd>{prepared.uri}</dd>
                </dl>
                <pre>{JSON.stringify(prepared.value, null, 2)}</pre>
                <button type="button" onClick={discard}>
                  Discard preparation
                </button>
              </section>
            )}
            {selected === id && !prepared && (
              <>
                {existing?.map((save) => (
                  <p className="source" key={save.key}>
                    Existing save · {save.value.savedAt ?? 'Date unknown'}
                    {save.value.$type === collections.track.$type && (
                      <small>Saved release · {save.value.release?.title ?? 'No release'}</small>
                    )}
                    <br />
                    {save.source?.uri}
                  </p>
                ))}
                <small>Validated preview · Nothing published</small>
                <pre>{JSON.stringify(value, null, 2)}</pre>
              </>
            )}
          </article>
        )
      })}
    </>
  )
}
