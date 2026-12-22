import { trackFromSingle } from './trackFromSingle'
import { LibraryLabel } from '../library/LibraryLabel'
import { formatCredits } from '../library/display'
import type { Library } from '../library/useLibrary'
import { useSearchLibrary } from '../search/useSearchLibrary'
import { addLabel, WriteStatus } from '../search/ResultRows'
import { publisher, type Single } from '../../../shared/catalogue'
import { useCatalogue } from '../../../shared/useCatalogue'

export function ArtistRelease({ library }: { library: Library }) {
  const catalogue = useSearchLibrary(library, 'track')
  const { data, error, loading, refresh } = useCatalogue()
  return (
    <section className="track" aria-label="Artist catalogue">
      <div className="toolbar">
        <span>@{publisher.handle}</span>
        <button type="button" disabled={loading || catalogue.saving} onClick={refresh}>
          Refresh catalogue
        </button>
      </div>
      {loading && <p role="status">Reading public singles…</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !error && data && (
        <Singles entries={data.singles} skipped={data.skipped} catalogue={catalogue} />
      )}
    </section>
  )
}

function Singles({
  entries,
  skipped,
  catalogue,
}: {
  entries: Single[]
  skipped: number
  catalogue: ReturnType<typeof useSearchLibrary>
}) {
  return (
    <>
      {skipped > 0 && <p>Skipped {skipped} invalid or unsupported entries.</p>}
      {entries.length === 0 && <p>No readable singles.</p>}
      {entries.map((entry) => (
        <SingleRow key={entry.key} entry={entry} catalogue={catalogue} />
      ))}
    </>
  )
}

function SingleRow({
  entry,
  catalogue,
}: {
  entry: Single
  catalogue: ReturnType<typeof useSearchLibrary>
}) {
  if (!entry.recordingCredits)
    return <p role="alert">{entry.song.title} · Artist profile unavailable. Refresh to retry.</p>
  const { id, value } = trackFromSingle(entry)
  const { existing, canAdd, attempt } = catalogue.statusFor(id)
  return (
    <article>
      <h2>
        <LibraryLabel value={value} />
      </h2>
      <small>
        {entry.song.artistCredits ? 'Explicit recording credit' : 'From artist profile'}
        {' · Release by '}
        {formatCredits(entry.releaseCredits) ?? 'Unavailable'}
      </small>
      {existing && <strong className="membership">✓ In library</strong>}
      {canAdd && (
        <button disabled={catalogue.saving} onClick={() => void catalogue.add(id, value)}>
          {addLabel(attempt?.status)}
        </button>
      )}
      {canAdd && <small>This track and its save date will be public.</small>}
      <WriteStatus library={catalogue} id={id} />
    </article>
  )
}
