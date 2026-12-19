import { resolveIdentity, type Identity } from './identity'
import { loadRepository } from './repository'
import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { loadExamples } from './examples'
import { collections, describe, search, type Save } from './library'
import './style.css'

const dates = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
const labels = { artist: 'Artists', releaseGroup: 'Release groups', recording: 'Recordings' }

function Entry({ save }: { save: Save }) {
  const { value, key } = save
  const { title, credit } = describe(value)
  return <details>
    <summary>
      <span className="disc" aria-hidden="true" />
      <span className="title">{title}{credit && <small>{credit}</small>}</span>
      {value.savedAt && <time dateTime={value.savedAt}>Saved {dates.format(new Date(value.savedAt))}</time>}
      <span className="source">{value.references?.map(ref =>
        ref.catalogue === 'musicbrainz.org' ? 'MusicBrainz' : ref.catalogue
      ).join(', ') ?? 'Unmatched'}</span>
    </summary>
    <pre>{save.source ? save.source.uri + '\nCID ' + save.source.cid : key}{'\n\n'}{JSON.stringify(value, null, 2)}</pre>
  </details>
}

type LibraryData = { saves: Save[], identity?: Identity, warnings: string[] }

function Library({ saves, identity, warnings }: LibraryData) {
  const [query, setQuery] = useState('')
  const results = search(saves, query)
  return <>
    <header>
      <div><span className="caption">{identity ? 'Public repository' : 'Local examples'}</span>
        <h1>{identity?.handle ?? (identity ? 'Public library' : 'My library')}</h1>
        {identity && <small>{identity.did}<br />{identity.pds}</small>}
      </div>
      <input type="search" aria-label="Search by title or artist" placeholder="Search by title or artist"
        value={query} onChange={event => setQuery(event.target.value)} />
    </header>
    {warnings.length > 0 && <details role="status">
      <summary>Skipped {warnings.length} records. The library may be incomplete.</summary>
      <pre>{warnings.join('\n')}</pre>
    </details>}
    {Object.entries(collections).map(([name, schema]) => {
      const group = results.filter(save => save.value.$type === schema.$type)
      return group.length > 0 && <section key={name} className={name}>
        <h2>{labels[name as keyof typeof labels]} <span>{group.length}</span></h2>
        {group.map(save => <Entry key={save.key} save={save} />)}
      </section>
    })}
    {!saves.length && <p>{warnings.length ? 'No readable saves.' : 'No saved artists, release groups or recordings in these collections.'}</p>}
    {saves.length > 0 && !results.length && <p>No saves match this search.</p>}

    {results.length > 0 && <footer>Open a save to inspect its record.</footer>}
  </>
}

function App({ examples }: { examples: LibraryData }) {
  const [data, setData] = useState<LibraryData | null>(examples)
  const [error, setError] = useState('')
  const request = useRef<AbortController | null>(null)

  async function load(input: string) {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    const { signal } = controller
    setData(null)
    setError('')
    try {
      const identity = await resolveIdentity(input, signal)
      const result = await loadRepository(identity, signal)
      if (!signal.aborted) setData({ ...result, identity })
    } catch (error) {
      if (!signal.aborted) setError(String(error))
    }
  }

  return <main>
    <form onSubmit={event => {
      event.preventDefault()
      void load(String(new FormData(event.currentTarget).get('account')))
    }}>
      <input name="account" required aria-label="Handle or DID" placeholder="Handle or DID" />
      <button>Load library</button>
      <button type="button" onClick={() => {
        request.current?.abort()
        setError('')
        setData(examples)
      }}>Local examples</button>
    </form>
    {error ? <p role="alert">{error}</p> : data
      ? <Library key={data.identity?.did} {...data} />
      : <p role="status">Loading public library…</p>}
  </main>
}

const root = createRoot(document.getElementById('root')!)
try {
  root.render(<App examples={{ saves: loadExamples(), warnings: [] }} />)
} catch (error) {
  root.render(<main><h1>Couldn’t load examples</h1><pre>{String(error)}</pre></main>)
}
