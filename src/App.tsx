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
  const { state, load, showExamples, updateTracks } = useLibrary(examples)
  const session = useSession()
  const { createTrack, updateTrack, deleteTrack } = session.busy ? {} : session
  const viewedDid = state.status === 'ready' ? state.data.identity?.did : undefined
  const removal = useRemoval(deleteTrack, viewedDid, updateTracks)

  return (
    <main>
      <SessionPanel session={session} onViewLibrary={() => void load(testAccount.did)} />
      {session.error && <p role="alert">{session.error}</p>}
      <LibraryLookup onLoad={load} onShowExamples={showExamples} />
      {import.meta.env.DEV && (
        <TrackSearch
          createTrack={createTrack}
          updateTrack={updateTrack}
          did={session.did}
          onTracksRead={updateTracks}
          afterRemoval={removal.tracks}
          removing={removal.busy}
          onPublishingChange={removal.setPublishing}
        />
      )}
      {removal.message && <p role="status">{removal.message}</p>}
      {state.status === 'error' && <p role="alert">{state.message}</p>}
      {state.status === 'loading' && <p role="status">Loading public library…</p>}
      {state.status === 'ready' && (
        <LibraryView onRemove={removal.onRemove} key={viewedDid} {...state.data} />
      )}
    </main>
  )
}
