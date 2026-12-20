import { TrackSearch } from './search/TrackSearch'
import { LibraryLookup } from './library/LibraryLookup'
import { LibraryView } from './library/LibraryView'
import { useLibrary } from './library/useLibrary'
import type { LibraryData } from './library/LibraryReader'
import { SessionPanel } from './session/SessionPanel'
import { useSession } from './session/useSession'
import { testAccount } from './session/testAccount'

export function App({ examples }: { examples: LibraryData }) {
  const { state, load, showExamples, updateTracks } = useLibrary(examples)
  const session = useSession()
  const canCreate = !!session.createTrack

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
        <TrackSearch
          createTrack={session.busy ? undefined : session.createTrack}
          did={session.did}
          onTracksRead={updateTracks}
        />
      )}
      {state.status === 'error' && <p role="alert">{state.message}</p>}
      {state.status === 'loading' && <p role="status">Loading public library…</p>}
      {state.status === 'ready' && <LibraryView key={state.data.identity?.did} {...state.data} />}
    </main>
  )
}
