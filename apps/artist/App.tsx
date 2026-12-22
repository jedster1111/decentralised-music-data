import { useEffect, useState } from 'react'
import band from '../../examples/catalogue/profile/self.json'
import song from '../../examples/catalogue/recording/3n5byzkyd4k2i.json'
import { formatCredits } from '../../shared/credits'
import { loopbackClientId } from '../../shared/oauth'
import { useSession, type Account } from '../../shared/useSession'
import {
  loadProfile,
  northPierKey,
  publisher,
  releaseKey,
  type Profile,
} from '../../shared/catalogue'
import {
  artistScope,
  canPublish,
  canPublishProfile,
  publishProfile,
  publishSingle,
} from './publish'

export const publisherOrigin = 'http://127.0.0.1:5177'
const artist = {
  ...publisher,
  scope: artistScope,
  clientIdFor(origin: string) {
    if (origin !== publisherOrigin) throw new Error('Unsupported sign-in origin')
    return loopbackClientId(origin, artistScope)
  },
}

export function App() {
  const { account, toggleSession, busy, available, error } = useSession(artist)
  const [profile, setProfile] = useState<Profile | null>()
  const [working, setWorking] = useState(false)
  const [message, setMessage] = useState('')
  const locked = busy || working

  useEffect(() => {
    const controller = new AbortController()
    loadProfile(controller.signal)
      .then(setProfile)
      .catch(() => {
        if (!controller.signal.aborted) setProfile(null)
      })
    return () => controller.abort()
  }, [])

  async function publish(action: (account: Account) => Promise<string>) {
    if (!account || locked) return
    setWorking(true)
    setMessage('')
    try {
      setMessage(await action(account))
    } catch (error) {
      setMessage(String(error))
    } finally {
      setWorking(false)
    }
  }

  function saveName(name: string) {
    return publish(async (account) => {
      const saved = await publishProfile(account, name, profile ?? undefined)
      setProfile(saved)
      return 'Public artist profile verified. Reload the manager to see the current name.'
    })
  }

  return (
    <main>
      <header>
        <div>
          <span className="caption">Test publisher · @{publisher.handle}</span>
          <h1>{profile?.value.name ?? 'Artist catalogue'}</h1>
        </div>
        <button type="button" disabled={locked || !available} onClick={toggleSession}>
          {account ? 'Sign out' : 'Sign in as publisher'}
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      <section className="catalogue">
        <h2>Artist profile</h2>
        <p>
          Recordings and releases use this name unless they have their own credit. Existing listener
          saves keep the name they saved.
        </p>
        {profile === undefined ? (
          <p>Reading the public profile…</p>
        ) : (
          <ProfileForm
            account={account}
            current={profile ?? undefined}
            locked={locked}
            save={saveName}
          />
        )}
        <Singles account={account} locked={locked} profile={profile} publish={publish} />
        {message && <p role="status">{message}</p>}
      </section>
      <footer>
        <a href="http://127.0.0.1:5174/">Open the listener’s library manager →</a>
      </footer>
    </main>
  )
}

function Singles({
  account,
  locked,
  profile,
  publish,
}: {
  account?: Account
  locked: boolean
  profile?: Profile | null
  publish: (action: (account: Account) => Promise<string>) => Promise<void>
}) {
  const singles = account && canPublish(account)
  function post(key: typeof northPierKey | typeof releaseKey) {
    return publish(async (account) => {
      const { song } = await publishSingle(account, key)
      return song.title + ' recording and release verified in the public catalogue.'
    })
  }
  return (
    <>
      <article>
        <span className="caption">From artist profile</span>
        <h2>North Pier</h2>
        <p>{profile?.value.name ?? 'Profile unavailable'} · Single · No streaming link</p>
        {singles && (
          <button disabled={locked || !profile} onClick={() => void post(northPierKey)}>
            Publish North Pier
          </button>
        )}
      </article>
      <article>
        <span className="caption">Explicit credit</span>
        <h2>{song.title}</h2>
        <p>
          {formatCredits(song.artistCredits)} · Test release ·{' '}
          <a href={song.sources[0].url}>Apple Music</a>
        </p>
        {singles && (
          <button disabled={locked} onClick={() => void post(releaseKey)}>
            Publish Windowlicker
          </button>
        )}
      </article>
      <small>Publishing a single creates a public recording and release.</small>
      {account && !locked && !singles && (
        <p role="alert">Sign out and sign in again to allow creation of recordings and releases.</p>
      )}
    </>
  )
}

function ProfileForm({
  account,
  current,
  locked,
  save,
}: {
  account?: Account
  current?: Profile
  locked: boolean
  save: (name: string) => Promise<void>
}) {
  if (!account) return current ? null : <p>No profile loaded. Sign in to publish one.</p>
  if (!canPublishProfile(account, current))
    return locked ? null : (
      <p role="alert">Sign out and sign in again to allow artist profile changes.</p>
    )
  return (
    <form
      key={current?.cid}
      onSubmit={(event) => {
        event.preventDefault()
        void save(String(new FormData(event.currentTarget).get('name')))
      }}
    >
      <label>
        Public artist name
        <input required name="name" defaultValue={current?.value.name ?? band.name} />
      </label>
      <button disabled={locked}>{current ? 'Update profile' : 'Publish profile'}</button>
    </form>
  )
}
