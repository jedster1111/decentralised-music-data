import { useState } from 'react'
import type { Track } from '../library/library'
import { formatCredits, formatDuration } from '../library/display'
import { LibraryLabel } from '../library/LibraryLabel'
import type { RecordingMatch } from './musicbrainz'
import { SavePreview } from './SavePreview'
import { useTrackLibrary, type SaveState } from './useTrackLibrary'
import type { SearchAccount } from './TrackSearch'

export function TrackRows({
  did,
  createTrack,
  updateTrack,
  onTracksRead,
  afterRemoval,
  removing,
  setPublishing,
  visible,
  selected,
  setSelected,
  offline = false,
}: SearchAccount & {
  setPublishing?: (busy: boolean) => void
  visible: RecordingMatch[]
  selected: string
  setSelected: (id: string) => void
  offline?: boolean
}) {
  const library = useTrackLibrary(
    { did, createTrack, updateTrack, onTracksRead, afterRemoval, removing },
    setPublishing,
  )
  const { status, refresh } = library
  const [choices, setChoices] = useState<Record<string, number>>({})
  return (
    <>
      {status === 'checking' && <p role="status">Checking your tracks…</p>}
      {(status === 'failed' || status === 'incomplete') && (
        <p role="alert">
          {status === 'incomplete'
            ? 'Some tracks could not be checked.'
            : 'Couldn’t check your tracks.'}{' '}
          Saving paused.{' '}
          <button type="button" onClick={() => refresh()}>
            Retry check
          </button>
        </p>
      )}

      {visible.map((match) => (
        <TrackRow
          key={match.id}
          match={match}
          library={library}
          choice={choices[match.id] ?? 0}
          onChoice={(choice) => setChoices({ ...choices, [match.id]: choice })}
          offline={offline}
          selected={selected === match.id}
          setSelected={setSelected}
        />
      ))}
    </>
  )
}

function withRelease(match: RecordingMatch, choice: number): Track {
  const { release, ...track } = match.value
  if (choice < 0) return track
  const selected = match.options[choice]?.context ?? release
  return selected ? { ...track, release: selected } : track
}

type ReleaseSelection = {
  match: RecordingMatch
  choice: number
  onChoice: (choice: number) => void
}
type TrackLibrary = ReturnType<typeof useTrackLibrary>

function TrackRow({
  match,
  library,
  choice,
  onChoice,
  offline,
  selected,
  setSelected,
}: ReleaseSelection & {
  library: TrackLibrary
  offline: boolean
  selected: boolean
  setSelected: (id: string) => void
}) {
  const { id } = match
  const value = withRelease(match, choice)
  if (offline)
    return (
      <article>
        <LibraryLabel value={value} />
      </article>
    )
  const { existing, canAdd, attempt } = library.statusFor(id)
  const status = attempt?.status
  return (
    <article>
      <TrackDetails
        match={match}
        choice={choice}
        onChoice={onChoice}
        locked={library.saving || status === 'uncertain'}
      />
      {existing && <strong className="membership">✓ In library</strong>}
      {canAdd && (
        <button type="button" disabled={library.saving} onClick={() => void library.add(id, value)}>
          {addLabel(status)}
        </button>
      )}
      <button
        type="button"
        aria-expanded={selected}
        onClick={() => setSelected(selected ? '' : id)}
      >
        {selected ? 'Hide preview' : 'Preview save'}
      </button>
      <a href={'https://musicbrainz.org/recording/' + id} target="_blank" rel="noreferrer">
        MusicBrainz ↗
      </a>

      <WriteStatus library={library} id={id} />
      <SavePreview
        expanded={selected}
        existing={existing}
        value={value}
        saving={library.saving}
        onEdit={
          library.canEdit
            ? (save) => void library.changeRelease(id, save, value.release)
            : undefined
        }
      />
    </article>
  )
}

function WriteStatus({ library, id }: { library: TrackLibrary; id: string }) {
  if (library.edit?.id === id) {
    const status = library.edit.status
    if (status === 'saving') return <small role="status">Updating release…</small>
    if (status === 'verified') return <small role="status">Public release change verified.</small>
    if (status === 'conflict')
      return (
        <p role="alert">
          This save changed or disappeared. Review the refreshed results before trying again.
        </p>
      )
    if (status === 'uncertain')
      return <p role="alert">Edit unconfirmed. Check your public library before trying again.</p>
    return <p role="alert">Couldn’t check this save. No edit sent.</p>
  }
  const { attempt } = library.statusFor(id)
  return attempt && <SaveStatus status={attempt.status} uri={attempt.draft.uri} />
}

function addLabel(status?: SaveState) {
  if (status === 'saving') return 'Adding…'
  if (status === 'uncertain') return 'Retry public save'
  return 'Add to library'
}

function SaveStatus({ status, uri }: { status: SaveState; uri: string }) {
  if (status === 'saving') return null
  if (status === 'verified') return <small role="status">Public save verified.</small>
  if (status === 'existing')
    return <small role="status">Already saved. Kept the original date and address.</small>
  if (status === 'blocked')
    return <p role="alert">Couldn’t check your tracks. No write sent. Try again.</p>
  return (
    <p role="alert">
      {status === 'conflict'
        ? 'A different record occupies this address. Nothing was overwritten.'
        : 'Save unconfirmed. Retry to check this address and reuse the same key and date.'}
      <br />
      {uri}
    </p>
  )
}

function TrackDetails({ match, choice, onChoice, locked }: ReleaseSelection & { locked: boolean }) {
  const { value, options, appearances, year } = match
  const duration = formatDuration(value.durationMs)
  return (
    <div className="match">
      <div>
        <strong>{value.title}</strong> · {formatCredits(value.artistCredits) ?? 'Unknown artist'}
        {value.version && <div className="version">{value.version}</div>}
        {options.length > 0 && (
          <div className="appearance">
            <label>
              Release
              <select
                value={choice}
                disabled={locked}
                onChange={(event) => onChoice(Number(event.target.value))}
              >
                {options.map(({ label }, index) => (
                  <option key={index} value={index}>
                    {label}
                  </option>
                ))}
                <option value={-1}>No release</option>
              </select>
            </label>
            {appearances > 1 && <small>On {appearances} official album or single editions</small>}
          </div>
        )}
      </div>
      <div className="facts">
        {year && (
          <span>
            First released <b>{year}</b>
          </span>
        )}
        {duration && <b aria-label={'Duration ' + duration}>{duration}</b>}
      </div>
    </div>
  )
}
