import { useRemoval } from './library/useRemoval'
import { CatalogueSearch } from './search/CatalogueSearch'
import { LibraryView } from './library/LibraryView'
import { useListenerLibrary } from './library/useListenerLibrary'
import type { LibraryWriters } from './library/LibraryWriter'
import { SessionPanel } from './session/SessionPanel'
import { useSession } from './session/useSession'

export function App() {
  const session = useSession()
  return (
    <main>
      <SessionPanel session={session} />
      {session.error && <p role="alert">{session.error}</p>}
      {session.did && (
        <MyLibrary key={session.did} did={session.did} writers={session.busy ? {} : session} />
      )}
    </main>
  )
}

function MyLibrary({ did, writers }: { did: string; writers: LibraryWriters }) {
  const { listener, state, refresh } = useListenerLibrary(did, writers)
  const removal = useRemoval(listener)
  return (
    <>
      {import.meta.env.DEV && <CatalogueSearch library={listener} />}
      <button type="button" onClick={refresh}>
        Refresh library
      </button>
      {removal.message && <p role="status">{removal.message}</p>}
      {state.status === 'error' && <p role="alert">{state.message}</p>}
      {state.status === 'loading' && <p role="status">Loading public library…</p>}
      {state.status === 'ready' && <LibraryView {...state} removalFor={removal.removalFor} />}
    </>
  )
}
