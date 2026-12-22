import { useState } from 'react'
import song from '../../examples/catalogue/recording/3n5byzkyd4k2i.json'
import single from '../../examples/catalogue/release/3n5byzkyd4l2i.json'
import { formatCredits } from '../library/display'
import { loopbackClientId } from '../session/oauth'
import { useSession } from '../session/useSession'
import { publisher } from './artist'
import { artistScope, canPublish, publishSingle } from './publish'

export const publisherOrigin = 'http://127.0.0.1:5177'
const artist = {
  ...publisher,
  scope: artistScope,
  clientId: loopbackClientId(publisherOrigin, artistScope),
}

export function Publisher() {
  const { account, toggleSession, busy, available, error } = useSession(artist)
  const [working, setWorking] = useState(false)
  const [message, setMessage] = useState('')
  const locked = busy || working

  async function publish() {
    if (!account || working) return
    setWorking(true)
    setMessage('')
    try {
      await publishSingle(account)
      setMessage('Recording and release verified in the public catalogue.')
    } catch (error) {
      setMessage(String(error))
    } finally {
      setWorking(false)
    }
  }

  return (
    <main>
      <header>
        <div>
          <span className="caption">Test publisher · @{publisher.handle}</span>
          <h1>{song.title}</h1>
        </div>
        <button type="button" disabled={locked || !available} onClick={toggleSession}>
          {account ? 'Sign out' : 'Sign in as publisher'}
        </button>
      </header>
      <h2>{formatCredits(song.artistCredits)}</h2>
      <p>
        Publish the recording with its <a href={song.sources[0].url}>Apple Music link</a> and the
        one-track release <i>{single.title}</i>. Both records will be public.
      </p>
      {error && <p role="alert">{error}</p>}
      {account &&
        (canPublish(account) ? (
          <button disabled={locked} onClick={publish}>
            {working ? 'Publishing…' : 'Publish recording and release'}
          </button>
        ) : (
          !busy && (
            <p role="alert">
              Sign out and sign in again to allow creation of recordings and releases.
            </p>
          )
        ))}
      {message && <p role="status">{message}</p>}
      <footer>
        <a href="http://127.0.0.1:5178/">Open the listener’s library manager →</a>
      </footer>
    </main>
  )
}
