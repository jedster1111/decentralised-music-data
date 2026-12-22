import { Playback } from '../playback/Playback'
import { useState, useRef, useEffect } from 'react'
import { isRecordingUri, parseCatalogueId } from '../../../shared/identifiers'
import type { Library } from './useLibrary'
import type { LibraryResult } from './LibraryReader'
import { LibraryLabel } from './LibraryLabel'
import { describe, search } from './display'
import { collections, hasTrialRecordingUri, type ManagedCollection, type Save } from './library'

const dates = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
const collectionKinds: ManagedCollection[] = ['track', 'release', 'artist']
const labels = { artist: 'Artist', release: 'Release', track: 'Track' }

const messages = {
  conflict: 'This save changed or disappeared. Review the refreshed library.',
  uncertain: 'Removal unconfirmed. Reload your public library before trying again.',
  blocked: 'Couldn’t check this save. No removal sent.',
}

function RemovalConfirmation({
  save,
  confirming,
  setConfirming,
  onRemove,
}: {
  save: Save
  confirming: boolean
  setConfirming: (confirming: boolean) => void
  onRemove: () => void
}) {
  return (
    <div className="removal">
      {confirming && (
        <span>
          Delete this public save of <strong>{describe(save.value).title}</strong>?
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
  )
}

function sourceLabel(entry: string) {
  if (isRecordingUri(entry)) return 'Recording AT URI'
  const { domain } = parseCatalogueId(entry)
  return domain === 'musicbrainz.org' ? 'MusicBrainz' : domain
}

function Entry({ save, onRemove }: { save: Save; onRemove?: () => void }) {
  const [confirming, setConfirming] = useState(false)
  const { value, key } = save
  const readOnly = hasTrialRecordingUri(value)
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
          {value.catalogueIds?.map(sourceLabel).join(', ') ??
            ('references' in value ? 'Earlier format' : 'Unmatched')}
        </span>
      </summary>
      {readOnly && <small>Saves with trial recording AT URIs are read-only.</small>}
      {!readOnly && onRemove && (
        <RemovalConfirmation
          save={save}
          confirming={confirming}
          setConfirming={setConfirming}
          onRemove={onRemove}
        />
      )}
      <pre>
        {save.source ? save.source.uri + '\nCID ' + save.source.cid : key}
        {'\n\n'}
        {JSON.stringify(value, null, 2)}
      </pre>
    </details>
  )
}

type Play = { selected?: string; choose: (uri: string) => void }

function LibraryRow({ save, play, onRemove }: { save: Save; play: Play; onRemove?: () => void }) {
  const { value, source } = save
  const { credit, details } = describe(value)
  const selected = source?.uri === play.selected
  return (
    <div className="library-row">
      {source && value.$type === collections.track.$type && (
        <button
          className="listen"
          aria-label={[
            'Listen to',
            value.title,
            credit,
            details,
            value.catalogueIds?.some(isRecordingUri) ? 'Artist catalogue' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          aria-pressed={selected}
          onClick={() => play.choose(source.uri)}
        >
          Listen
        </button>
      )}
      <Entry save={save} onRemove={onRemove} />
    </div>
  )
}

function LibraryHeading({ identity }: Pick<LibraryResult, 'identity'>) {
  return (
    <div>
      <span className="caption">Player · Public repository</span>
      <h1>{identity.handle ?? 'My library'}</h1>
      <details className="repository">
        <summary>Repository details</summary>
        <small>
          {identity.did}
          {identity.pds && (
            <>
              <br />
              {identity.pds}
            </>
          )}
        </small>
      </details>
    </div>
  )
}

export function LibraryView({ library }: { library: Library }) {
  const { data, writing, refresh, loading, error } = library
  return (
    <>
      <button type="button" disabled={!!writing} onClick={refresh}>
        Refresh library
      </button>
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">Loading public library…</p>}
      {data && <LibraryContents data={data} library={library} />}
    </>
  )
}

function ReadWarnings({ warnings }: Pick<LibraryResult, 'warnings'>) {
  if (!warnings.length) return null
  const noun = warnings.length === 1 ? 'record or page' : 'records or pages'
  return (
    <details role="status">
      <summary>
        Skipped {warnings.length} {noun}. Refresh to retry.
      </summary>
      <pre>{warnings.join('\n')}</pre>
    </details>
  )
}

function LibraryContents({ data, library }: { data: LibraryResult; library: Library }) {
  const { saves, identity, warnings } = data
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState('')
  if (message && library.writing) setMessage('')
  const status = library.writing === 'remove' ? 'Removing save…' : message
  const results = search(saves, query)
  const [selection, setSelection] = useState({ uri: '', request: 0 })
  const selected = saves.find((save) => save.source?.uri === selection.uri)
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    if (selection.uri) panel.current?.focus()
  }, [selection])
  function choose(uri: string) {
    setSelection((previous) => ({ uri, request: previous.request + 1 }))
  }
  return (
    <>
      {status && <p role="status">{status}</p>}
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
      <ReadWarnings warnings={warnings} />
      <div className="library-columns">
        <div>
          {collectionKinds.map((kind) => (
            <CollectionSection
              key={kind}
              kind={kind}
              results={results}
              library={library}
              onMessage={setMessage}
              play={{ selected: selection.uri, choose }}
            />
          ))}
          {!saves.length && (
            <p>
              {warnings.length
                ? 'No readable saves.'
                : 'No saved artists, releases or tracks in these collections.'}
            </p>
          )}
          {saves.length > 0 && !results.length && <p>No saves match this search.</p>}

          {results.length > 0 && <footer>Open a save to inspect its record.</footer>}
        </div>
        <aside ref={panel} id="playback" tabIndex={-1}>
          <Playback
            key={[selection.request, library.revision, selected?.source?.cid].join('/')}
            selected={selected}
          />
        </aside>
      </div>
    </>
  )
}

function CollectionSection({
  kind,
  results,
  play,
  library,
  onMessage,
}: {
  kind: ManagedCollection
  results: Save[]
  play: Play
  library: Library
  onMessage: (message: string) => void
}) {
  const saves = results.filter((save) => save.value.$type === collections[kind].$type)
  if (!saves.length) return null

  const { removeSave } = library.actionsFor(kind)
  async function remove(save: Save) {
    const result = await removeSave?.(save)
    if (!result) return
    onMessage(
      result.outcome === 'verified'
        ? labels[kind] + ' removed from your public library.'
        : messages[result.outcome],
    )
  }

  return (
    <section className={kind}>
      <h2>
        {labels[kind]}s <span>{saves.length}</span>
      </h2>
      {saves.map((save) => (
        <LibraryRow
          play={play}
          key={save.key + (save.source?.cid ?? '')}
          save={save}
          onRemove={removeSave && save.source ? () => remove(save) : undefined}
        />
      ))}
    </section>
  )
}
