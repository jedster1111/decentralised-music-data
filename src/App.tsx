import { useRemoval } from './library/useRemoval'
import { TrackSearch } from './search/TrackSearch'
import { LibraryLookup } from './library/LibraryLookup'
import { LibraryView } from './library/LibraryView'
import { useLibrary } from './library/useLibrary'
import type { LibraryData } from './library/LibraryReader'
import { SessionPanel } from './session/SessionPanel'
import { useSession } from './session/useSession'
import { testAccount } from './session/testAccount'

export function App({ examples }: { examples: LibraryData }) {
  const session = useSession()
  const { state, load, showExamples, listener } = useLibrary(
    examples,
    session.did,
    session.busy ? {} : session,
  )
  const viewedDid = state.status === 'ready' ? state.data.identity?.did : undefined
  const removal = useRemoval(listener, viewedDid)

  return (
    <main>
      <SessionPanel session={session} onViewLibrary={() => void load(testAccount.did)} />
      {session.error && <p role="alert">{session.error}</p>}
      <LibraryLookup onLoad={load} onShowExamples={showExamples} />
      {import.meta.env.DEV && <TrackSearch library={listener} />}
      {removal.message && <p role="status">{removal.message}</p>}
      {state.status === 'error' && <p role="alert">{state.message}</p>}
      {state.status === 'loading' && <p role="status">Loading public library…</p>}
      {state.status === 'ready' && (
        <LibraryView
          incompleteTracks={state.incompleteTracks}
          onRemove={removal.onRemove}
          key={viewedDid}
          {...state.data}
        />
      )}
    </main>
  )
}
