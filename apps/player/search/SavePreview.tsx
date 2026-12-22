import {
  collections,
  hasTrialRecordingUri,
  type RecordValue,
  type Save,
  type Track,
} from '../library/library'
import { releaseChange } from '../library/editTrack'

type EditControls = { saving: boolean; onEdit?: (save: Save) => void }

function ReleaseEdit({
  save,
  next,
  saving,
  onEdit,
}: EditControls & { save: Save; next: Track['release'] }) {
  if (!onEdit || !save.source || save.value.$type !== collections.track.$type) return null
  if (hasTrialRecordingUri(save.value))
    return <small>Saves with trial recording AT URIs are read-only.</small>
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

function ExistingSave({
  save,
  next,
  showAddress,
  expanded,
  ...controls
}: EditControls & {
  save: Save
  next: Track['release']
  showAddress: boolean
  expanded: boolean
}) {
  const { value, source } = save
  return (
    <p className="source">
      {showAddress && <>Existing save · {value.savedAt ?? 'Date unknown'}</>}
      {value.$type === collections.track.$type && (
        <small>Saved release · {value.release?.title ?? 'No release'}</small>
      )}
      {showAddress && source && <small>{source.uri}</small>}
      {expanded && source && <small>CID · {source.cid}</small>}
      <ReleaseEdit save={save} next={next} {...controls} />
    </p>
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
  const nextRelease = value.$type === collections.track.$type ? value.release : undefined
  return (
    <>
      {existing?.map((save) => (
        <ExistingSave
          key={save.key}
          save={save}
          next={nextRelease}
          showAddress={showAddress}
          expanded={expanded}
          {...controls}
        />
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
