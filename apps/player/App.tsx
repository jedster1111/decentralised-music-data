import { useState } from 'react'
import { CatalogueSearch } from './search/CatalogueSearch'
import { LibraryView } from './library/LibraryView'
import { useLibrary } from './library/useLibrary'
import type { Account } from '../../shared/useSession'
import { SessionPanel } from './session/SessionPanel'
import { useSession } from '../../shared/useSession'
import { publisher } from '../../shared/catalogue'
import { ArtistRelease } from './catalogue/ArtistRelease'
import { CatalogueBrowser } from './catalogue/CatalogueBrowser'
import { catalogueAddress } from './catalogue/catalogueApi'

import { testAccount } from './session/testAccount'
import { clientIdFor, requestedScope } from './session/oauth'

const listener = { ...testAccount, scope: requestedScope, clientIdFor }

export function App() {
  const session = useSession(listener)
  const [browsing, setBrowsing] = useState(false)
  return (
    <main className="listener">
      <SessionPanel session={session} />
      {session.error && <p role="alert">{session.error}</p>}
      {session.account || browsing ? (
        <MyLibrary key={session.account?.did ?? 'public'} account={session.account} />
      ) : (
        <Welcome open={() => setBrowsing(true)} />
      )}
    </main>
  )
}

function Welcome({ open }: { open: () => void }) {
  return (
    <div className="welcome">
      <div>
        <span className="caption">Player</span>
        <h1>Play your library.</h1>
        <p>
          Explore the test listener’s saved music and listen with Apple Music or YouTube. Sign in to
          add or edit saves.
        </p>
        <button onClick={open}>Open public library →</button>
      </div>
      <div aria-hidden="true" className="vinyl" />
    </div>
  )
}

function MyLibrary({ account }: { account?: Account }) {
  const library = useLibrary(account)
  const base = catalogueAddress()
  const [browse, setBrowse] = useState(false)
  return (
    <>
      {account && <CatalogueSearch library={library} />}
      <details
        className="catalogue"
        onToggle={(event) => {
          if (event.currentTarget.open) setBrowse(true)
        }}
      >
        <summary>
          <strong className="title">Artist catalogue</strong>
          <small>
            {base ? 'ATProto · Search publishers' : '@' + publisher.handle + ' · Singles'}
          </small>
        </summary>
        {browse &&
          (base ? (
            <CatalogueBrowser base={base} library={library} />
          ) : (
            <ArtistRelease library={library} />
          ))}
      </details>
      <LibraryView library={library} />
    </>
  )
}
