import { TrackSearch } from './search/TrackSearch'
import { LibraryLookup } from './library/LibraryLookup'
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
      <LibraryLookup onLoad={load} onShowExamples={showExamples} />
      {import.meta.env.DEV && (
        <TrackSearch did={session.did} canCreate={canCreate && !session.busy} />
      )}
      {state.status === 'error' && <p role="alert">{state.message}</p>}
      {state.status === 'loading' && <p role="status">Loading public library…</p>}
      {state.status === 'ready' && <LibraryView key={state.data.identity?.did} {...state.data} />}
    </main>
  )
}
