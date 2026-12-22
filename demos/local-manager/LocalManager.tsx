import { useEffect, useState } from 'react'
import { formatCredits } from '../../apps/player/library/display'
import { LibraryLabel } from '../../apps/player/library/LibraryLabel'
import { indexSaves } from '../../apps/player/library/membership'
import {
  readLibrary,
  readReleases,
  resetDemo,
  saveTrack,
  type LocalSave,
  type Recording,
  type Release,
} from './repository'

function Catalogue({
  releases,
  saves,
  busy,
  onSave,
}: {
  releases: Release[]
  saves: LocalSave[]
  busy: boolean
  onSave: (recording: Recording, release: string) => void
}) {
  const [selection, setSelection] = useState(0)
  const { title, tracks } = releases[selection]
  const index = indexSaves('track', saves)
  return (
    <section aria-label="Band catalogue">
      <div className="album">
        <img src="/cover.svg" alt="" />
        <div>
          <span className="caption">The Tide Tables</span>
          <select
            aria-label="Release"
            value={selection}
            onChange={(event) => setSelection(Number(event.target.value))}
          >
            {releases.map((release, i) => (
              <option key={i} value={i}>
                {release.title}
              </option>
            ))}
          </select>
          <small>
            {tracks.length === 1 ? 'Single · 1 track' : 'Album · ' + tracks.length + ' tracks'}
          </small>
        </div>
      </div>
      <ol>
        {tracks.map((recording, i) => {
          const saved = index.has(recording.uri)
          return (
            <li key={i}>
              <span className="position">{String(i + 1).padStart(2, '0')}</span>
              <span className="title">
                {recording.title}
                {recording.artistCredits.length > 1 && (
                  <small>{formatCredits(recording.artistCredits)}</small>
                )}
              </span>
              {saved ? (
                <strong>In library</strong>
              ) : (
                <button
                  disabled={busy}
                  aria-label={'Save ' + recording.title}
                  onClick={() => onSave(recording, title)}
                >
                  + Save
                </button>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function MyTracks({ saves }: { saves: LocalSave[] }) {
  return (
    <section className="track">
      <h2>
        My library <span>{saves.length}</span>
      </h2>
      {saves.length === 0 ? (
        <p>
          Your library is empty. Try saving <b>North Pier</b>, track 3 on <i>Low Water</i>.
        </p>
      ) : (
        <p>Open a track to inspect the save read back from your local repository.</p>
      )}
      {saves.map(({ uri, value }) => (
        <details key={uri}>
          <summary>
            <span className="disc" aria-hidden="true" />
            <LibraryLabel value={value} />
          </summary>
          <pre>{uri + '\n\n' + JSON.stringify(value, null, 2)}</pre>
        </details>
      ))}
      <a href="/player">Open Soundings player →</a>
    </section>
  )
}

export function LocalManager() {
  const [releases, setReleases] = useState<Release[]>()
  const [saves, setSaves] = useState<LocalSave[]>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    readLibrary()
      .then(setSaves)
      .catch(() => setError('Couldn’t read your library. Reload to retry.'))
    readReleases()
      .then(setReleases)
      .catch(() => setReleases([]))
  }, [])

  async function save(recording: Recording, title: string) {
    setBusy(true)
    setError('')
    try {
      setSaves(await saveTrack(recording, title))
    } catch {
      setError('Couldn’t confirm the save. Reload to check your library before retrying.')
    } finally {
      setBusy(false)
    }
  }

  async function reset() {
    setBusy(true)
    try {
      await resetDemo()
      location.reload()
    } catch {
      setError('Couldn’t reset the demo. Reload to try again.')
      setBusy(false)
    }
  }

  return (
    <main className="local">
      <header>
        <div>
          <span className="caption">Library manager · Local simulation</span>
          <h1>Artist catalogue</h1>
        </div>
        <button type="button" onClick={reset} disabled={busy}>
          Reset demo
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      <div className="columns">
        {releases && saves && releases.length > 0 ? (
          <Catalogue releases={releases} saves={saves} busy={busy} onSave={save} />
        ) : releases?.length === 0 ? (
          <p>Catalogue unavailable. Restore it in Soundings and reload to browse.</p>
        ) : (
          <p>Loading…</p>
        )}
        {saves && <MyTracks saves={saves} />}
      </div>
      <footer>
        All records are fictional. Reset clears the local library and restores the original
        distributor.
      </footer>
    </main>
  )
}
