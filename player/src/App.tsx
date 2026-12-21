import { useState, type SubmitEvent } from 'react'
import { acceptsHandle, handle, loadLibrary, type Collection, type Library } from './library'
import { schemas, credits, recordingId, type Save, type Track } from './records'
import { Player } from './Player'

const sections = Object.keys(schemas) as (keyof Library)[]

function RecordArt() {
  return (
    <div className="art" aria-hidden="true">
      <div className="vinyl" />
    </div>
  )
}

function Open({
  open,
  busy,
  error,
}: {
  open: (input: string) => void
  busy: boolean
  error: string
}) {
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    open(String(new FormData(event.currentTarget).get('handle')))
  }
  return (
    <section className="welcome">
      <div>
        <p className="kicker">Independent YouTube player</p>
        <h1>
          Play your
          <br />
          library<span>.</span>
        </h1>
        <p>Browse your public AT Protocol saves and choose a YouTube video for each track.</p>
        <form onSubmit={submit}>
          <label htmlFor="handle">Test account handle</label>
          <div className="field">
            <input
              required
              name="handle"
              id="handle"
              defaultValue={handle}
              spellCheck={false}
              autoCapitalize="none"
            />
            <button disabled={busy}>{busy ? 'Opening…' : 'Open library →'}</button>
          </div>
        </form>
        {error && <p role="alert">{error}</p>}
      </div>
      <RecordArt />
    </section>
  )
}

function Warning({ name, collection }: { name: string; collection: Collection }) {
  const { skipped, interrupted } = collection
  if (!skipped && !interrupted) return null
  return (
    <p role="alert">
      {name} may be incomplete.{' '}
      {skipped > 0 && 'Skipped invalid or repeated saves (' + skipped + '). '}
      {interrupted && 'Couldn’t finish reading the collection.'}
    </p>
  )
}

function duration(ms?: number) {
  if (!ms) return
  const total = Math.round(ms / 1000)
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0')
}

function Row({
  save: { uri, value },
  index,
  selected,
  choose,
}: {
  save: Save
  index: number
  selected: boolean
  choose: (save: Save<Track>) => void
}) {
  const title = value.$type === schemas.Artists.$type ? value.name : value.title
  const names = value.$type === schemas.Artists.$type ? '' : credits(value.artistCredits)
  const track = value.$type === schemas.Tracks.$type ? value : undefined
  const info = (
    <>
      <span className={'sleeve sleeve' + (index % 5)} aria-hidden="true" />
      <span>
        <strong>{title}</strong>
        <span className="credit">
          {names}
          {track?.version && ' · ' + track.version}
        </span>
      </span>
      {track && (
        <>
          <span className="time">{duration(track.durationMs)}</span>
          <span aria-hidden="true" className="arrow">
            ↗
          </span>
        </>
      )}
    </>
  )
  return (
    <li className={selected ? 'selected' : ''}>
      {track ? (
        <button
          className="row"
          aria-pressed={selected}
          onClick={() => choose({ uri, value: track })}
        >
          {info}
        </button>
      ) : (
        <div className="row">{info}</div>
      )}
      <details>
        <summary>AT URI</summary>
        <code>{uri}</code>
      </details>
    </li>
  )
}

function Browser({ library }: { library: Library }) {
  const [section, setSection] = useState<keyof Library>('Tracks')
  const [selectedUri, select] = useState<string>()
  const selected = library.Tracks.saves.find((save) => save.uri === selectedUri)
  function choose(save: Save<Track>) {
    select(save.uri)
    requestAnimationFrame(() => {
      const panel = document.getElementById('listen')!
      panel.focus({ preventScroll: true })
      const { top } = panel.getBoundingClientRect()
      if (matchMedia('(max-width: 840px)').matches || top < 0 || top >= window.innerHeight) {
        panel.scrollIntoView()
      }
    })
  }
  const current = library[section]
  return (
    <>
      {sections.map((name) => (
        <Warning key={name} name={name} collection={library[name]} />
      ))}
      <div className="library">
        <section id="browse">
          <h1>
            Library<span>.</span>
          </h1>
          <nav aria-label="Saved items">
            {sections.map((name) => (
              <button key={name} aria-pressed={name === section} onClick={() => setSection(name)}>
                {name} <span>{library[name].saves.length}</span>
              </button>
            ))}
          </nav>
          <ul>
            {current.saves.map((save, i) => (
              <Row
                key={save.uri}
                save={save}
                index={i}
                selected={selected?.uri === save.uri}
                choose={choose}
              />
            ))}
          </ul>
          {!current.saves.length && !current.skipped && !current.interrupted && (
            <p>No saved {section.toLowerCase()}.</p>
          )}
          <small>
            Only explicit saves appear here. Credits and track associations stay with the music.
          </small>
        </section>
        <aside id="listen" tabIndex={-1}>
          {selected ? (
            <Player key={selected.uri + recordingId(selected.value)} save={selected} />
          ) : (
            <div className="intro">
              <RecordArt />
              <h2>Choose a track</h2>
              <p>
                See your preferred video or find a match with MusicBrainz. Press play on YouTube to
                listen.
              </p>
            </div>
          )}
          {selected && (
            <a href="#browse" className="back">
              ↑ Back to library
            </a>
          )}
        </aside>
      </div>
    </>
  )
}

export default function App() {
  const [library, setLibrary] = useState<Library>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function open(input: string) {
    setBusy(true)
    setError('')
    try {
      setLibrary(await loadLibrary(input))
    } catch {
      setError(
        acceptsHandle(input)
          ? 'Couldn’t verify the public account. Check your connection and try again.'
          : 'Use ' + handle + ' for this demo.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <header>
        <div className="wrap">
          <strong className="brand">
            <span aria-hidden="true" />
            Side A
          </strong>
          {library ? (
            <div className="account">
              {handle}
              <button className="link" disabled={busy} onClick={() => open(handle)}>
                {busy ? 'Refreshing…' : 'Refresh'}
              </button>
            </div>
          ) : (
            <small>Read-only · No sign-in</small>
          )}
        </div>
      </header>
      <main className="wrap">
        {library ? (
          <>
            {error && <p role="alert">{error}</p>}
            <Browser library={library} />
          </>
        ) : (
          <Open open={open} error={error} busy={busy} />
        )}
      </main>
    </>
  )
}
