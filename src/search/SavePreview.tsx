import { collections, type Save, type Track } from '../library/library'
import { releaseChange } from './editTrack'

type EditControls = { saving: boolean; onEdit?: (save: Save) => void }

function ReleaseEdit({
  save,
  next,
  saving,
  onEdit,
}: EditControls & { save: Save; next: Track['release'] }) {
  if (!onEdit || !save.source || save.value.$type !== collections.track.$type) return null
  const change = releaseChange(save.value.release, next)
  if (change === 'unsupported')
    return <small>This release has extra data that this editor can’t safely replace.</small>
  if (change === 'same') return <small>Choose a different release above to edit this save.</small>
  return (
    <>
      <small>Only this track’s release will change. The save date and address stay the same.</small>
      <button type="button" disabled={saving} onClick={() => onEdit(save)}>
        {next ? 'Change public release to ' + next.title : 'Remove release from public track'}
      </button>
    </>
  )
}

export function SavePreview({
  existing,
  value,
  ...controls
}: EditControls & { existing?: Save[]; value: Track }) {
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
          <ReleaseEdit save={save} next={value.release} {...controls} />
        </p>
      ))}
      <small>Catalogue preview</small>
      <pre>{JSON.stringify(value, null, 2)}</pre>
    </>
  )
}
