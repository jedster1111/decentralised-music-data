import { collections, type RecordValue, type Save, type Track } from '../library/library'
import { releaseChange } from '../library/editTrack'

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
  if (change === 'same') return null
  return (
    <button type="button" disabled={saving} onClick={() => onEdit(save)}>
      {next ? 'Change public release to ' + next.title : 'Remove release from public track'}
    </button>
  )
}

export function SavePreview({
  existing,
  value,
  expanded,
  ...controls
}: EditControls & { existing?: Save[]; value: RecordValue; expanded: boolean }) {
  if (!expanded && !controls.onEdit) return null
  const showAddress = expanded || (existing?.length ?? 0) > 1
  return (
    <>
      {existing?.map((save) => (
        <p className="source" key={save.key}>
          {showAddress && <>Existing save · {save.value.savedAt ?? 'Date unknown'}</>}
          {save.value.$type === collections.track.$type && (
            <small>Saved release · {save.value.release?.title ?? 'No release'}</small>
          )}
          {showAddress && save.source && <small>{save.source.uri}</small>}
          {expanded && save.source && <small>CID · {save.source.cid}</small>}
          <ReleaseEdit
            save={save}
            next={value.$type === collections.track.$type ? value.release : undefined}
            {...controls}
          />
        </p>
      ))}
      {expanded && (
        <>
          <small>Catalogue preview</small>
          <pre>{JSON.stringify(value, null, 2)}</pre>
        </>
      )}
    </>
  )
}
