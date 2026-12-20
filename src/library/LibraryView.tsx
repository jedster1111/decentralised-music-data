import { useState } from 'react'
import { parseCatalogueId } from './catalogue'
import type { LibraryData } from './LibraryReader'
import { LibraryLabel } from './LibraryLabel'
import { search } from './display'
import { collections, type Save } from './library'

const dates = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
const labels = { artist: 'Artists', release: 'Releases', track: 'Tracks' }

type Removal = { removalFor: (save: Save) => (() => void) | undefined }

function Entry({ save, onRemove }: { save: Save; onRemove?: () => void }) {
  const [confirming, setConfirming] = useState(false)
  const { value, key } = save
  return (
    <details
      onToggle={(event) => {
        if (!event.currentTarget.open) setConfirming(false)
      }}
    >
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
      {onRemove && value.$type !== collections.artist.$type && (
        <div className="removal">
          {confirming && (
            <span>
              Delete this public save of <strong>{value.title}</strong>?
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              if (confirming) onRemove()
              setConfirming(!confirming)
            }}
          >
            {confirming ? 'Confirm removal' : 'Remove from library'}
          </button>
          {confirming && (
            <button type="button" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          )}
        </div>
      )}
      <pre>
        {save.source ? save.source.uri + '\nCID ' + save.source.cid : key}
        {'\n\n'}
        {JSON.stringify(value, null, 2)}
      </pre>
    </details>
  )
}

function LibraryHeading({ identity }: Pick<LibraryData, 'identity'>) {
  return (
    <div>
      <span className="caption">{identity ? 'Public repository' : 'Local examples'}</span>
      <h1>{identity?.handle ?? (identity ? 'Public library' : 'My library')}</h1>
      {identity && (
        <small>
          {identity.did}
          {identity.pds && (
            <>
              <br />
              {identity.pds}
            </>
          )}
        </small>
      )}
    </div>
  )
}

export function LibraryView({
  saves,
  identity,
  warnings,
  incomplete,
  removalFor,
}: LibraryData & Removal & { incomplete?: string }) {
  const [query, setQuery] = useState('')
  const results = search(saves, query)
  return (
    <>
      <header>
        <LibraryHeading identity={identity} />
        <input
          type="search"
          aria-label="Search by title or artist"
          placeholder="Title, artist, version or release"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </header>
      {incomplete && (
        <p role="status">Some {incomplete} could not be loaded. The library may be incomplete.</p>
      )}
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
                <Entry
                  onRemove={removalFor(save)}
                  key={save.key + (save.source?.cid ?? '')}
                  save={save}
                />
              ))}
            </section>
          )
        )
      })}
      {!saves.length && (
        <p>
          {warnings.length || incomplete
            ? 'No readable saves.'
            : 'No saved artists, releases or tracks in these collections.'}
        </p>
      )}
      {saves.length > 0 && !results.length && <p>No saves match this search.</p>}

      {results.length > 0 && <footer>Open a save to inspect its record.</footer>}
    </>
  )
}
