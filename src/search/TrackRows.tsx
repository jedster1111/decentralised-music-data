import { useState } from 'react'
import { formatCredits, formatDuration } from '../library/library'
import { LibraryLabel } from '../library/LibraryLabel'
import type { RecordingMatch } from './musicbrainz'
import { PreparedSave, SavePreview } from './SavePreview'
import { useTrackLibrary } from './useTrackLibrary'

export type Account = { did?: string; canCreate?: boolean }

export function TrackRows({
  did,
  canCreate,
  visible,
  selected,
  setSelected,
  offline = false,
}: Account & {
  visible: RecordingMatch[]
  selected: string
  setSelected: (id: string) => void
  offline?: boolean
}) {
  const library = useTrackLibrary(did)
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
          Preparation paused.{' '}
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
          canCreate={canCreate}
          offline={offline}
          selected={selected === match.id}
          setSelected={setSelected}
        />
      ))}
    </>
  )
}

function withRelease(match: RecordingMatch, choice: number) {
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
  canCreate,
  offline,
  selected,
  setSelected,
}: ReleaseSelection & {
  library: TrackLibrary
  canCreate?: boolean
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
  const { statusFor, refresh, discard } = library
  const { existing, prepared, canPrepare } = statusFor(id)
  return (
    <article>
      <TrackDetails
        match={match}
        choice={choice}
        onChoice={onChoice}
        locked={!!prepared || library.status === 'checking'}
      />
      <button
        type="button"
        aria-expanded={selected}
        onClick={() => {
          discard()
          setSelected(selected ? '' : id)
        }}
      >
        {selected ? 'Hide preview' : 'Preview save'}
      </button>
      {existing ? (
        <strong className="membership">✓ In library</strong>
      ) : (
        canCreate &&
        canPrepare && (
          <button
            type="button"
            onClick={() => {
              setSelected(id)
              refresh({ id, value })
            }}
          >
            Prepare save
          </button>
        )
      )}
      <a href={'https://musicbrainz.org/recording/' + id} target="_blank" rel="noreferrer">
        MusicBrainz ↗
      </a>

      {prepared && <PreparedSave prepared={prepared} discard={discard} />}
      {selected && !prepared && <SavePreview existing={existing} value={value} />}
    </article>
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
