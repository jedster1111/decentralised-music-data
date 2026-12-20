import { TrackSearch } from './search/TrackSearch'
import { LibraryView } from './library/LibraryView'
import { useLibrary, type LibraryData } from './library/useLibrary'
import { SessionPanel } from './session/SessionPanel'
import { useSession } from './session/useSession'
import { testAccount } from './session/testAccount'
import { trackScope } from './session/oauth'

export function App({ examples }: { examples: LibraryData }) {
  const { state, load, showExamples } = useLibrary(examples)
  const session = useSession()
  const canCreate = session.scope?.split(' ').includes(trackScope)

  return (
    <main>
      <SessionPanel
        session={session}
        canCreate={canCreate}
        onViewLibrary={() => void load(testAccount.did)}
      />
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
