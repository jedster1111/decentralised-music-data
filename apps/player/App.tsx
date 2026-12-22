import { useState } from 'react'
import { CatalogueSearch } from './search/CatalogueSearch'
import { LibraryView } from './library/LibraryView'
import { useLibrary } from './library/useLibrary'
import type { Account } from '../../shared/useSession'
import { SessionPanel } from './session/SessionPanel'
import { useSession } from '../../shared/useSession'
import { ArtistRelease } from './catalogue/ArtistRelease'

import { testAccount } from './session/testAccount'
import { clientIdFor, requestedScope } from './session/oauth'

const listener = { ...testAccount, scope: requestedScope, clientIdFor }

export function App() {
  const session = useSession(listener)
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
  const [browse, setBrowse] = useState(false)
  return (
    <>
      <CatalogueSearch library={library} />
      <details
        className="catalogue"
        onToggle={(event) => {
          if (event.currentTarget.open) setBrowse(true)
        }}
      >
        <summary>Artist catalogue</summary>
        {browse && <ArtistRelease library={library} />}
      </details>
      <LibraryView library={library} />
    </>
  )
}
