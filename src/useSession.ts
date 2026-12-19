import { useEffect, useState } from 'react'
import { createClient } from './oauth'
import { testAccount } from './testAccount'

export function useSession() {
  const [client, setClient] = useState<Awaited<ReturnType<typeof createClient>>>()
  const [did, setDid] = useState<string>()
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let dispose: (() => Promise<void>) | undefined
    async function start() {
      const oauth = await createClient((sub) => {
        if (active && sub === testAccount.did) setDid(undefined)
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
      setDid(sub)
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
        setDid(undefined)
      } else {
        await oauth.signInRedirect(testAccount.handle, { scope: 'atproto' })
      }
    } catch {
      setError(did ? 'Couldn’t confirm sign-out.' : 'Sign-in didn’t finish. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return { did, busy, error, toggleSession, available: !!client }
}
