import { CatalogueSearch } from './search/CatalogueSearch'
import { LibraryView } from './library/LibraryView'
import { useLibrary } from './library/useLibrary'
import type { Account } from './session/useSession'
import { SessionPanel } from './session/SessionPanel'
import { useSession } from './session/useSession'
import { ArtistRelease } from './catalogue/ArtistRelease'

export function App() {
  const session = useSession()
  return (
    <main>
      <SessionPanel session={session} />
      {session.error && <p role="alert">{session.error}</p>}
      {session.account && <MyLibrary key={session.account.did} account={session.account} />}
    </main>
  )
}

function MyLibrary({ account }: { account: Account }) {
  const library = useLibrary(account)
  return (
    <>
      {import.meta.env.MODE === 'apple' ? (
        <ArtistRelease library={library} />
      ) : (
        <CatalogueSearch library={library} />
      )}
      <LibraryView library={library} />
    </>
  )
}
