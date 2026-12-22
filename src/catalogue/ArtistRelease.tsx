import { useEffect, useState } from 'react'
import { LibraryLabel } from '../library/LibraryLabel'
import type { Library } from '../library/useLibrary'
import { useSearchLibrary } from '../search/useSearchLibrary'
import { addLabel, WriteStatus } from '../search/ResultRows'
import { publisher, readSingle, trackFromSingle } from './artist'

export function ArtistRelease({ library }: { library: Library }) {
  const [track, setTrack] = useState<ReturnType<typeof trackFromSingle> | null>()
  const catalogue = useSearchLibrary(library, 'track')

  useEffect(() => {
    const controller = new AbortController()
    readSingle(controller.signal)
      .then(trackFromSingle)
      .then(setTrack)
      .catch(() => {
        if (!controller.signal.aborted) setTrack(null)
      })
    return () => controller.abort()
  }, [])

  if (track === undefined) return <p>Loading the test release…</p>
  if (!track) return <p role="alert">Couldn’t read the test release. Reload after publication.</p>
  const { id, value } = track
  const { existing, canAdd, attempt } = catalogue.statusFor(id)
  return (
    <section className="catalogue track" aria-label="Artist catalogue">
      <span className="caption">Test publisher · @{publisher.handle}</span>
      <article>
        <h2>
          <LibraryLabel value={value} />
        </h2>
        {existing && <strong className="membership">✓ In library</strong>}
        {canAdd && (
          <button disabled={catalogue.saving} onClick={() => void catalogue.add(id, value)}>
            {addLabel(attempt?.status)}
          </button>
        )}
        <a href="http://127.0.0.1:5179/">Open Soundings →</a>
        {canAdd && <small>This track and its save date will be public.</small>}
        <WriteStatus library={catalogue} id={id} />
      </article>
    </section>
  )
}
