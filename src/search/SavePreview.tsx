import { collections, type Save, type Track } from '../library/library'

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
          {save.source && <small>CID · {save.source.cid}</small>}
        </p>
      ))}
      <small>Catalogue preview</small>
      <pre>{JSON.stringify(value, null, 2)}</pre>
    </>
  )
}
