import { collections, type Save, type Track } from '../library/library'
import { testAccount } from '../session/testAccount'
import type { PreparedTrack } from './useTrackLibrary'

export function PreparedSave({
  prepared,
  discard,
}: {
  prepared: PreparedTrack
  discard: () => void
}) {
  return (
    <section className="prepared" aria-label="Prepared track save">
      <strong>Prepared save · Nothing published</strong>
      <p>
        No exact track match in @{testAccount.handle}’s library. Publishing would make this record
        and its date public.
      </p>
      <dl>
        <dt>Repository</dt>
        <dd>{prepared.did}</dd>
        <dt>Collection</dt>
        <dd>{prepared.value.$type}</dd>
        <dt>Record key</dt>
        <dd>{prepared.rkey}</dd>
        <dt>Proposed date</dt>
        <dd>{prepared.value.savedAt}</dd>
        <dt>AT URI</dt>
        <dd>{prepared.uri}</dd>
      </dl>
      <pre>{JSON.stringify(prepared.value, null, 2)}</pre>
      <button type="button" onClick={discard}>
        Discard preparation
      </button>
    </section>
  )
}

export function SavePreview({ existing, value }: { existing?: Save[]; value: Track }) {
  return (
    <>
      {existing?.map((save) => (
        <p className="source" key={save.key}>
          Existing save · {save.value.savedAt ?? 'Date unknown'}
          {save.value.$type === collections.track.$type && (
            <small>Saved release · {save.value.release?.title ?? 'No release'}</small>
          )}
          <br />
          {save.source?.uri}
        </p>
      ))}
      <small>Validated preview · Nothing published</small>
      <pre>{JSON.stringify(value, null, 2)}</pre>
    </>
  )
}
