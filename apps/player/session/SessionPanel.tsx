import { permissionsFor } from './oauth'
import { testAccount } from './testAccount'
import type { useSession } from '../../../shared/useSession'

export function SessionPanel({ session }: { session: ReturnType<typeof useSession> }) {
  return (
    <section className="session" aria-label="Test account">
      <div>
        <span className="caption">{session.account ? 'Signed in as' : 'Test account'}</span>
        <strong>@{testAccount.handle}</strong>
        {!session.account && (
          <small>
            Requests permission to add and remove tracks, releases and artists, and edit tracks.
            Signing in publishes nothing.
          </small>
        )}
        {session.account?.scope && (
          <Grants scope={session.account.scope} did={session.account.did} />
        )}
      </div>
      <button disabled={session.busy || !session.available} onClick={session.toggleSession}>
        {session.account ? 'Sign out' : 'Sign in with test account'}
      </button>
    </section>
  )
}

function Grants({ scope, did }: { scope: string; did: string }) {
  const track = permissionsFor(scope, 'track')
  const release = permissionsFor(scope, 'release')
  const artist = permissionsFor(scope, 'artist')
  return (
    <>
      {!track.create && <small>Sign out and sign in again to request track creation.</small>}
      {!track.update && <small>Sign out and sign in again to request track editing.</small>}
      {!track.remove && <small>Sign out and sign in again to request track removal.</small>}
      {(!release.create || !release.remove) && (
        <small>Sign out and sign in again to request release creation and removal.</small>
      )}
      {(!artist.create || !artist.remove) && (
        <small>Sign out and sign in again to request artist creation and removal.</small>
      )}
      <details>
        <summary>Account details</summary>
        <small>{did}</small>
        <small>
          Granted scopes <code>{scope}</code>
        </small>
      </details>
    </>
  )
}
