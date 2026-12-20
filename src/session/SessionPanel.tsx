import { testAccount } from './testAccount'
import type { useSession } from './useSession'

export function SessionPanel({
  session,
  canCreate,
  onViewLibrary,
}: {
  session: ReturnType<typeof useSession>
  canCreate?: boolean
  onViewLibrary: () => void
}) {
  return (
    <section className="session" aria-label="Test account">
      <div>
        <span className="caption">{session.did ? 'Signed in as' : 'Test account'}</span>
        <strong>@{testAccount.handle}</strong>
        {session.did && <small>{session.did}</small>}
        {!session.did && (
          <small>Requests permission to create track saves. Signing in publishes nothing.</small>
        )}
        {session.scope && (
          <>
            <small>
              {canCreate ? 'Create-only track scope granted.' : 'Create-only track scope missing.'}
            </small>
            {!canCreate && <small>Sign out and sign in again to request track creation.</small>}
            <small>
              Granted scopes <code>{session.scope}</code>
            </small>
          </>
        )}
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
