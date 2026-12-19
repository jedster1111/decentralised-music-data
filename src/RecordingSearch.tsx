import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { searchRecordings } from './musicbrainz'

const pageSize = 10

export function RecordingSearch() {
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
    if (!title) return setError('Enter a recording title.')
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
        <strong className="title">Find a recording</strong> <small>MusicBrainz</small>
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
          Search covers recordings on official releases, including live albums. Only submitted
          searches go to MusicBrainz. Previewing a record publishes nothing.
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
                    ? 'No readable recordings.'
                    : 'No recordings found.'}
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
                Favours exact matches and recordings on official albums and singles. Live versions,
                remixes and videos usually appear lower.
              </small>
            )}
            {visible.map(({ id, value, duration, year, note, lead, others, appearances }) => (
              <article key={id}>
                <div className="match">
                  <div>
                    <strong>{value.title}</strong> · {value.artistCredit ?? 'Unknown artist'}
                    {note && <div className="version">{note}</div>}
                    {lead && (
                      <div className="appearance">
                        <span>{lead.label || 'Release'}</span> <b>{lead.title}</b>
                        {appearances > 1 && (
                          <small>On {appearances} official album or single releases</small>
                        )}
                      </div>
                    )}
                    {others.length > 0 && (
                      <details>
                        <summary>
                          Also appears on {others.length} other{' '}
                          {others.length === 1 ? 'title' : 'titles'}
                        </summary>
                        <ul>
                          {others.map((title) => (
                            <li key={title}>{title}</li>
                          ))}
                        </ul>
                      </details>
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
                  onClick={() => setSelected(selected === id ? '' : id)}
                >
                  {selected === id ? 'Hide preview' : 'Preview record'}
                </button>
                <a
                  href={'https://musicbrainz.org/recording/' + id}
                  target="_blank"
                  rel="noreferrer"
                >
                  MusicBrainz ↗
                </a>
                {selected === id && (
                  <>
                    <small>Validated preview · Nothing published</small>
                    <pre>{JSON.stringify(value, null, 2)}</pre>
                  </>
                )}
              </article>
            ))}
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
