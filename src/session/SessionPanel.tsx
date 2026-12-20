import { testAccount } from './testAccount'
import type { useSession } from './useSession'

export function SessionPanel({
  session,
  onViewLibrary,
}: {
  session: ReturnType<typeof useSession>
  onViewLibrary: () => void
}) {
  return (
    <section className="session" aria-label="Test account">
      <div>
        <span className="caption">{session.did ? 'Signed in as' : 'Test account'}</span>
        <strong>@{testAccount.handle}</strong>
        {session.did && <small>{session.did}</small>}
        {!session.did && (
          <small>
            Requests permission to add and remove tracks, releases and artists, and edit tracks.
            Signing in publishes nothing.
          </small>
        )}
        {session.scope && <Grants session={session} />}
      </div>
      {session.did && (
        <button type="button" onClick={onViewLibrary}>
          View my library
        </button>
      )}
      <button disabled={session.busy || !session.available} onClick={session.toggleSession}>
        {session.did ? 'Sign out' : 'Sign in with test account'}
      </button>
    </section>
  )
}

function Grants({ session }: { session: ReturnType<typeof useSession> }) {
  const { track = {}, release = {}, artist = {} } = session
  return (
    <>
      <small>{track.create ? 'Track creation granted.' : 'Track creation missing.'}</small>
      {!track.create && <small>Sign out and sign in again to request track creation.</small>}
      {!session.updateTrack && <small>Sign out and sign in again to request track editing.</small>}
      {!track.remove && <small>Sign out and sign in again to request track removal.</small>}
      {(!release.create || !release.remove) && (
        <small>Sign out and sign in again to request release creation and removal.</small>
      )}
      {(!artist.create || !artist.remove) && (
        <small>Sign out and sign in again to request artist creation and removal.</small>
      )}
      <small>
        Granted scopes <code>{session.scope}</code>
      </small>
    </>
  )
}
