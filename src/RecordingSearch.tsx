import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { searchRecordings, type parseResults } from './musicbrainz'

export function RecordingSearch() {
  const [results, setResults] = useState<ReturnType<typeof parseResults>>()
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
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current || seconds) return
    const fields = new FormData(event.currentTarget)
    const title = String(fields.get('title')).trim()
    setResults(undefined)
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
            <p role="status">
              {results.matches.length
                ? 'Showing ' +
                  results.matches.length +
                  (results.total > results.matches.length ? ' of ' + results.total : '') +
                  (results.total === 1 ? ' match' : ' matches') +
                  ' in MusicBrainz order.'
                : results.skipped
                  ? 'No readable recordings.'
                  : 'No recordings found.'}
              {results.skipped > 0 && ' Skipped ' + results.skipped + ' invalid results.'}
            </p>
            {results.matches.map(({ id, value, duration, year, note, lead, others }) => (
              <article key={id}>
                <div className="match">
                  <div>
                    <strong>{value.title}</strong> · {value.artistCredit ?? 'Unknown artist'}
                    {note && <div className="version">{note}</div>}
                    {lead && (
                      <div className="appearance">
                        <span>{lead.label || 'Release'}</span> <b>{lead.title}</b>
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
          </>
        )}
      </div>
    </details>
  )
}
