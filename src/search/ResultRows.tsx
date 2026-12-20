import type { ListenerCollection } from '../library/useListenerLibrary'
import { useState } from 'react'
import { collections, type Track } from '../library/library'
import { formatCredits, formatDuration } from '../library/display'
import { LibraryLabel } from '../library/LibraryLabel'
import type { Match, RecordingMatch } from './musicbrainz'
import { SavePreview } from './SavePreview'
import { useSearchLibrary, type SaveState } from './useSearchLibrary'

export function ResultRows({
  library: options,
  visible,
  selected,
  setSelected,
  offline = false,
}: {
  library: ListenerCollection
  visible: Match[]
  selected: string
  setSelected: (id: string) => void
  offline?: boolean
}) {
  const library = useSearchLibrary(options)
  const { status, refresh, kind } = library
  const [choices, setChoices] = useState<Record<string, number>>({})
  return (
    <>
      {status === 'checking' && <p role="status">Checking your {kind}s…</p>}
      {(status === 'failed' || status === 'incomplete') && (
        <p role="alert">
          {status === 'incomplete'
            ? 'Some ' + kind + 's could not be checked.'
            : 'Couldn’t check your ' + kind + 's.'}{' '}
          Saving paused.{' '}
          <button type="button" onClick={() => refresh()}>
            Retry check
          </button>
        </p>
      )}

      {visible.map((match) => (
        <ResultRow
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
type SearchLibrary = ReturnType<typeof useSearchLibrary>

function ResultRow({
  match,
  library,
  choice,
  onChoice,
  offline,
  selected,
  setSelected,
}: Omit<ReleaseSelection, 'match'> & {
  match: Match
  library: SearchLibrary
  offline: boolean
  selected: boolean
  setSelected: (id: string) => void
}) {
  const { id } = match
  const value = 'options' in match ? withRelease(match, choice) : match.value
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
      {'options' in match ? (
        <TrackDetails
          match={match}
          choice={choice}
          onChoice={onChoice}
          locked={library.saving || status === 'uncertain'}
        />
      ) : (
        <div className="match">
          <LibraryLabel value={match.value} />
          <div className="facts">
            {[match.label, match.year, match.note].filter(Boolean).join(' · ')}
          </div>
        </div>
      )}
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
      <a
        href={
          'https://musicbrainz.org/' +
          (library.kind === 'track' ? 'recording' : 'release-group') +
          '/' +
          id
        }
        target="_blank"
        rel="noreferrer"
      >
        MusicBrainz ↗
      </a>

      <WriteStatus library={library} id={id} />
      <SavePreview
        expanded={selected}
        existing={existing}
        value={value}
        saving={library.saving}
        onEdit={
          library.canEdit && value.$type === collections.track.$type
            ? (save) => void library.changeRelease(id, save, value.release)
            : undefined
        }
      />
    </article>
  )
}

function WriteStatus({ library, id }: { library: SearchLibrary; id: string }) {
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
  return (
    attempt && <SaveStatus kind={library.kind} status={attempt.status} uri={attempt.draft.uri} />
  )
}

function addLabel(status?: SaveState) {
  if (status === 'saving') return 'Adding…'
  if (status === 'uncertain') return 'Retry public save'
  return 'Add to library'
}

function SaveStatus({ status, uri, kind }: { kind: string; status: SaveState; uri: string }) {
  if (status === 'saving') return null
  if (status === 'verified') return <small role="status">Public save verified.</small>
  if (status === 'existing')
    return <small role="status">Already saved. Kept the original date and address.</small>
  if (status === 'blocked')
    return <p role="alert">Couldn’t check your {kind}s. No write sent. Try again.</p>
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
