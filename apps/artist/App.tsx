import { useState } from 'react'
import { publisher, type Profile, type Recording } from '../../shared/catalogue'
import { formatCredits } from '../../shared/credits'
import { loopbackClientId } from '../../shared/oauth'
import { useCatalogue } from '../../shared/useCatalogue'
import { useSession, type Account } from '../../shared/useSession'
import {
  artistScope,
  canEditRecording,
  canPublish,
  canPublishProfile,
  publishProfile,
} from './publish'
import { TrackForm } from './TrackForm'
import './artist.css'

export const publisherOrigin = 'http://127.0.0.1:5177'
const artist = {
  ...publisher,
  scope: artistScope,
  clientIdFor(origin: string) {
    if (origin !== publisherOrigin) throw new Error('Unsupported sign-in origin')
    return loopbackClientId(origin, artistScope)
  },
}

export function App() {
  const session = useSession(artist)
  const { account, busy } = session
  const catalogue = useCatalogue()
  const { data, loading, error: readError, refresh } = catalogue
  const [working, setWorking] = useState(false)
  const [message, setMessage] = useState('')
  const locked = loading || busy || working

  async function publish(action: (account: Account) => Promise<string>) {
    if (!account || locked || readError) return
    setMessage('')
    setWorking(true)
    try {
      setMessage(await action(account))
      refresh()
    } catch (reason) {
      setMessage(
        reason instanceof Error
          ? reason.message
          : 'Couldn’t verify this change. Refresh your catalogue.',
      )
    } finally {
      setWorking(false)
    }
  }

  const editor = account && !readError ? { account, locked, publish } : undefined
  return (
    <main className="studio">
      <ArtistHeader session={session} name={data?.artist?.value.name} locked={locked} />
      {working && <p role="status">Verifying your public change…</p>}
      {message && (
        <p className="feedback" role="status">
          {message}
        </p>
      )}
      <Published catalogue={catalogue} editor={editor} locked={locked} />
    </main>
  )
}

function ArtistHeader({
  session,
  name,
  locked,
}: {
  session: ReturnType<typeof useSession>
  name?: string
  locked: boolean
}) {
  const { account, toggleSession, available, error } = session
  return (
    <>
      <header className="masthead">
        <div>
          <span className="caption">Artist · @{publisher.handle}</span>
          <h1>{name ?? 'Artist catalogue'}</h1>
        </div>
        <button disabled={locked || !available} onClick={toggleSession}>
          {account ? 'Sign out' : 'Sign in as publisher'}
        </button>
      </header>
      {error && <p role="alert">{error}</p>}

      {account ? (
        <p>
          Profile edits, recordings and links are public. Existing listener saves keep the title and
          credit they saved.
        </p>
      ) : (
        <p>
          Sign in to edit your artist name, publish a single or change a track’s streaming links.
        </p>
      )}
    </>
  )
}

function Published({
  catalogue,
  editor,
  locked,
}: {
  catalogue: ReturnType<typeof useCatalogue>
  editor?: Editor
  locked: boolean
}) {
  const { data, loading, error, refresh } = catalogue
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {editor && data && <Controls editor={editor} profile={data.artist} />}
      <div className="toolbar">
        <h2>
          Published tracks <span>{data?.recordings.length}</span>
        </h2>
        <button type="button" disabled={locked} onClick={refresh}>
          Refresh catalogue
        </button>
      </div>
      {loading && <p role="status">Reading public catalogue…</p>}
      {!!data?.skipped && <p>Skipped {data.skipped} invalid or unsupported entries.</p>}
      {data?.recordings.length === 0 && <p>No published tracks yet.</p>}
      {data?.recordings.map((entry) => (
        <Track
          key={entry.uri + entry.cid}
          entry={entry}
          editor={editor}
          artistName={data.artist?.value.name}
          releases={data.singles
            .filter((item) => item.uri === entry.uri)
            .map((item) => item.single.title)}
        />
      ))}
    </>
  )
}

export type Editor = {
  account: Account
  locked: boolean
  publish: (action: (account: Account) => Promise<string>) => Promise<void>
}

function Controls({ editor, profile }: { editor: Editor; profile?: Profile }) {
  const { account, locked, publish } = editor
  const name = canPublishProfile(account, profile)
  const create = canPublish(account)
  return (
    <section className="catalogue">
      {name && (
        <form
          key={profile?.cid}
          onSubmit={(event) => {
            event.preventDefault()
            const value = String(new FormData(event.currentTarget).get('name'))
            void publish(async (account) => {
              await publishProfile(account, value, profile)
              return 'Public artist profile verified.'
            })
          }}
        >
          <label>
            Public artist name
            <input name="name" required disabled={locked} defaultValue={profile?.value.name} />
          </label>
          <button disabled={locked}>{profile ? 'Update profile' : 'Publish profile'}</button>
        </form>
      )}
      <small>
        {profile
          ? 'This name applies unless a track or release has its own credit.'
          : 'No profile loaded. Refresh or publish a profile before creating singles.'}
      </small>
      {(!name || !create || !canEditRecording(account)) && !locked && (
        <p role="alert">
          Sign out and sign in again to grant missing profile or recording permissions.
        </p>
      )}
      {create && profile && (
        <details className="new-single">
          <summary>Publish a new single</summary>
          <TrackForm editor={editor} />
        </details>
      )}
    </section>
  )
}

function Track({
  entry,
  editor,
  artistName,
  releases,
}: {
  entry: Recording
  editor?: Editor
  artistName?: string
  releases: string[]
}) {
  const { song } = entry
  return (
    <details className="published">
      <summary>
        <span className="disc" aria-hidden="true" />
        <span className="title">
          {song.title}
          <small>
            {formatCredits(song.artistCredits) ?? artistName ?? 'Profile unavailable'} ·{' '}
            {song.artistCredits ? 'Explicit credit' : 'From artist profile'}
          </small>
        </span>
        <span className="source">
          {song.sources.length === 1 ? '1 link' : song.sources.length + ' links'}
        </span>
      </summary>
      <div className="track-body">
        {releases.length > 0 && <p>Released on {releases.join(' · ')}</p>}
        {editor && canEditRecording(editor.account) ? (
          <TrackForm editor={editor} current={entry} />
        ) : (
          song.sources.map(({ url }, index) => <p key={index}>{url}</p>)
        )}
        <small>{entry.uri}</small>
      </div>
    </details>
  )
}
