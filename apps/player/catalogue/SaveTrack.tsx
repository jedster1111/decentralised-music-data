import type { Track } from '../library/library'
import { addLabel, WriteStatus } from '../search/ResultRows'
import type { useSearchLibrary } from '../search/useSearchLibrary'

export type TrackLibrary = ReturnType<typeof useSearchLibrary>

export function SaveTrack({
  catalogue,
  id,
  value,
}: {
  catalogue: TrackLibrary
  id: string
  value: Track
}) {
  const { existing, canAdd, attempt } = catalogue.statusFor(id)
  return (
    <>
      {existing && <strong className="membership">✓ In library</strong>}
      {canAdd && (
        <button disabled={catalogue.saving} onClick={() => void catalogue.add(id, value)}>
          {addLabel(attempt?.status)}
        </button>
      )}
      {canAdd && <small>This track and its save date will be public.</small>}
      <WriteStatus library={catalogue} id={id} />
    </>
  )
}
