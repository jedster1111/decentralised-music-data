import { useState } from 'react'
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
    <pre>{key}{'\n\n'}{JSON.stringify(value, null, 2)}</pre>
  </details>
}

function Library({ saves }: { saves: Save[] }) {
  const [query, setQuery] = useState('')
  const results = search(saves, query)
  return <main>
    <header>
      <div><span className="caption">Local examples</span><h1>My library</h1></div>
      <input type="search" aria-label="Search by title or artist" placeholder="Search by title or artist"
        value={query} onChange={event => setQuery(event.target.value)} />
    </header>
    {Object.entries(collections).map(([name, schema]) => {
      const group = results.filter(save => save.value.$type === schema.$type)
      return group.length > 0 && <section key={name} className={name}>
        <h2>{labels[name as keyof typeof labels]} <span>{group.length}</span></h2>
        {group.map(save => <Entry key={save.key} save={save} />)}
      </section>
    })}
    {!results.length && <p>No saves match this search.</p>}
    <footer>Open a save to inspect its record.</footer>
  </main>
}

const root = createRoot(document.getElementById('root')!)
try {
  root.render(<Library saves={loadExamples()} />)
} catch (error) {
  root.render(<main><h1>Couldn’t load examples</h1><pre>{String(error)}</pre></main>)
}
