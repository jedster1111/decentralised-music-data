import { useEffect, useState } from 'react'
import { LibraryLabel } from '../library/LibraryLabel'
import { formatCredits } from '../library/display'
import type { Library } from '../library/useLibrary'
import { useSearchLibrary } from '../search/useSearchLibrary'
import { addLabel, WriteStatus } from '../search/ResultRows'
import {
  northPierKey,
  publisher,
  readSingle,
  releaseKey,
  trackFromSingle,
  type Single,
} from './artist'

export function ArtistRelease({ library }: { library: Library }) {
  const catalogue = useSearchLibrary(library, 'track')
  return (
    <section className="catalogue track" aria-label="Artist catalogue">
      <span className="caption">Test publisher · @{publisher.handle}</span>
      <SingleRow title="Windowlicker" rkey={releaseKey} catalogue={catalogue} />
      <SingleRow title="North Pier" rkey={northPierKey} catalogue={catalogue} />
      <a href="http://127.0.0.1:5179/">Open Soundings →</a>
    </section>
  )
}

function SingleRow({
  rkey,
  title,
  catalogue,
}: {
  rkey: string
  title: string
  catalogue: ReturnType<typeof useSearchLibrary>
}) {
  const [entry, setEntry] = useState<Single | null>()

  useEffect(() => {
    const controller = new AbortController()
    readSingle(controller.signal, rkey)
      .then(setEntry)
      .catch(() => {
        if (!controller.signal.aborted) setEntry(null)
      })
    return () => controller.abort()
  }, [rkey])

  if (entry === undefined) return <p>Loading {title}…</p>
  if (!entry) return <p>Couldn’t load {title}. Reload after publication.</p>
  if (!entry.recordingCredits)
    return <p role="alert">{entry.song.title} · Artist profile unavailable. Reload to retry.</p>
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
