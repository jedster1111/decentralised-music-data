import { useState } from 'react'
import { parseCatalogueId } from './catalogue'
import type { LibraryData } from './useLibrary'
import { collections, describe, search, type Save } from './library'

const dates = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
const labels = { artist: 'Artists', release: 'Releases', track: 'Tracks' }

export function LibraryLabel({ value }: { value: Save['value'] }) {
  const { title, credit, details } = describe(value)
  return (
    <span className="title">
      {title}
      {credit && <small>{credit}</small>}
      {details && <small className="track-details">{details}</small>}
    </span>
  )
}

function Entry({ save }: { save: Save }) {
  const { value, key } = save
  return (
    <details>
      <summary>
        <span className="disc" aria-hidden="true" />
        <LibraryLabel value={value} />
        {value.savedAt && (
          <time dateTime={value.savedAt}>Saved {dates.format(new Date(value.savedAt))}</time>
        )}
        <span className="source">
          {value.catalogueIds
            ?.map((entry) => {
              const { domain } = parseCatalogueId(entry)
              return domain === 'musicbrainz.org' ? 'MusicBrainz' : domain
            })
            .join(', ') ?? ('references' in value ? 'Earlier format' : 'Unmatched')}
        </span>
      </summary>
      <pre>
        {save.source ? save.source.uri + '\nCID ' + save.source.cid : key}
        {'\n\n'}
        {JSON.stringify(value, null, 2)}
      </pre>
    </details>
  )
}

export function LibraryView({ saves, identity, warnings }: LibraryData) {
  const [query, setQuery] = useState('')
  const results = search(saves, query)
  return (
    <>
      <header>
        <div>
          <span className="caption">{identity ? 'Public repository' : 'Local examples'}</span>
          <h1>{identity?.handle ?? (identity ? 'Public library' : 'My library')}</h1>
          {identity && (
            <small>
              {identity.did}
              <br />
              {identity.pds}
            </small>
          )}
        </div>
        <input
          type="search"
          aria-label="Search by title or artist"
          placeholder="Title, artist, version or release"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </header>
      {warnings.length > 0 && (
        <details role="status">
          <summary>Skipped {warnings.length} records. The library may be incomplete.</summary>
          <pre>{warnings.join('\n')}</pre>
        </details>
      )}
      {Object.entries(collections).map(([name, schema]) => {
        const group = results.filter((save) => save.value.$type === schema.$type)
        return (
          group.length > 0 && (
            <section key={name} className={name}>
              <h2>
                {labels[name as keyof typeof labels]} <span>{group.length}</span>
              </h2>
              {group.map((save) => (
                <Entry key={save.key} save={save} />
              ))}
            </section>
          )
        )
      })}
      {!saves.length && (
        <p>
          {warnings.length
            ? 'No readable saves.'
            : 'No saved artists, releases or tracks in these collections.'}
        </p>
      )}
      {saves.length > 0 && !results.length && <p>No saves match this search.</p>}

      {results.length > 0 && <footer>Open a save to inspect its record.</footer>}
    </>
  )
}
