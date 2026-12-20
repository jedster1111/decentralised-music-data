import { useEffect, useState } from 'react'
import { createClient, requestedScope } from './oauth'
import type { LibraryWriters } from '../library/LibraryWriter'
import { libraryWriters } from './libraryWriters'
import { testAccount } from './testAccount'

export function useSession() {
  const [client, setClient] = useState<Awaited<ReturnType<typeof createClient>>>()
  const [account, setAccount] = useState<LibraryWriters & { did: string; scope?: string }>()
  const did = account?.did
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let dispose: (() => Promise<void>) | undefined
    async function start() {
      const oauth = await createClient((sub) => {
        if (active && sub === testAccount.did) setAccount(undefined)
      })
      if (!active) return oauth.dispose()
      dispose = () => oauth.dispose()
      setClient(oauth)
      const result = await oauth.init()
      if (!active || !result) return
      const sub = result.session.sub
      if (sub !== testAccount.did) {
        setError('Only the dedicated test account can sign in.')
        await oauth.revoke(sub)
        return
      }
      setAccount({ did: sub })
      try {
        const { scope } = await result.session.getTokenInfo()
        const writers = libraryWriters(result.session, scope)
        if (active) setAccount((current) => current && { ...current, scope, ...writers })
      } catch {
        if (active) setError('Couldn’t check granted permissions.')
      }
    }
    start()
      .catch(() => {
        if (active) setError('Sign-in was cancelled or the session couldn’t be opened.')
      })
      .finally(() => {
        if (active) setBusy(false)
      })
    return () => {
      active = false
      void dispose?.()
    }
  }, [])

  async function toggleSession() {
    const oauth = client
    if (!oauth) return
    setBusy(true)
    setError('')
    try {
      if (did) {
        await oauth.revoke(did)
        setAccount(undefined)
      } else {
        await oauth.signInRedirect(testAccount.handle, { scope: requestedScope })
      }
    } catch {
      setError(did ? 'Couldn’t confirm sign-out.' : 'Sign-in didn’t finish. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return {
    did,
    track: account?.track,
    updateTrack: account?.updateTrack,
    release: account?.release,
    artist: account?.artist,
    scope: account?.scope,
    busy,
    error,
    toggleSession,
    available: !!client,
  }
}
