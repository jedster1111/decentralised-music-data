import { TrackSearch } from './TrackSearch'
import { LibraryView } from './LibraryView'
import { useLibrary, type LibraryData } from './useLibrary'
import { useSession } from './useSession'
import { testAccount } from './testAccount'
import { trackScope } from './oauth'

export function App({ examples }: { examples: LibraryData }) {
  const { state, load, showExamples } = useLibrary(examples)
  const session = useSession()
  const canCreate = session.scope?.split(' ').includes(trackScope)

  return (
    <main>
      <section className="session" aria-label="Test account">
        <div>
          <span className="caption">{session.did ? 'Signed in as' : 'Test account'}</span>
          <strong>@{testAccount.handle}</strong>
          {session.did && <small>{session.did}</small>}
          {!session.did && (
            <small>Requests permission to create track saves. This test publishes nothing.</small>
          )}
          {session.scope && (
            <>
              <small>
                {canCreate
                  ? 'Create-only track scope granted.'
                  : 'Create-only track scope missing.'}
              </small>
              {!canCreate && <small>Sign out and sign in again to request track creation.</small>}
              <small>
                Granted scopes <code>{session.scope}</code>
              </small>
            </>
          )}
        </div>
        {session.did && (
          <button type="button" onClick={() => void load(testAccount.did)}>
            View my library
          </button>
        )}
        <button disabled={session.busy || !session.available} onClick={session.toggleSession}>
          {session.did ? 'Sign out' : 'Sign in with test account'}
        </button>
      </section>
      {session.error && <p role="alert">{session.error}</p>}
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void load(String(new FormData(event.currentTarget).get('account')))
        }}
      >
        <input name="account" required aria-label="Handle or DID" placeholder="Handle or DID" />
        <button>Load library</button>
        <button type="button" onClick={showExamples}>
          Local examples
        </button>
      </form>
      {import.meta.env.DEV && (
        <TrackSearch did={session.did} canCreate={canCreate && !session.busy} />
      )}
      {state.status === 'error' && <p role="alert">{state.message}</p>}
      {state.status === 'loading' && <p role="status">Loading public library…</p>}
      {state.status === 'ready' && <LibraryView key={state.data.identity?.did} {...state.data} />}
    </main>
  )
}
