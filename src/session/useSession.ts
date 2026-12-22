import { useEffect, useState } from 'react'
import { createClient, requestedScope } from './oauth'
import type { OAuthSession } from '@atproto/oauth-client-browser'
import { testAccount } from './testAccount'

export type Account = {
  did: string
  scope?: string
  fetch: OAuthSession['fetchHandler']
}

const listener = { ...testAccount, scope: requestedScope }

export function useSession(target: typeof listener & { clientId?: string } = listener) {
  const [client, setClient] = useState<Awaited<ReturnType<typeof createClient>>>()
  const [account, setAccount] = useState<Account>()
  const did = account?.did
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let dispose: (() => Promise<void>) | undefined
    async function start() {
      const oauth = await createClient((sub) => {
        if (active && sub === target.did) setAccount(undefined)
      }, target.clientId)
      if (!active) return oauth.dispose()
      dispose = () => oauth.dispose()
      setClient(oauth)
      const result = await oauth.init()
      if (!active || !result) return
      const sub = result.session.sub
      if (sub !== target.did) {
        setError('Only the dedicated test account can sign in.')
        await oauth.revoke(sub)
        return
      }
      setAccount({ did: sub, fetch: (path, init) => result.session.fetchHandler(path, init) })
      try {
        const { scope } = await result.session.getTokenInfo()
        if (active) setAccount((current) => current && { ...current, scope })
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
  }, [target])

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
        await oauth.signInRedirect(target.handle, { scope: target.scope })
      }
    } catch {
      setError(did ? 'Couldn’t confirm sign-out.' : 'Sign-in didn’t finish. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return {
    account: busy && account ? { ...account, scope: undefined } : account,
    busy,
    error,
    toggleSession,
    available: !!client,
  }
}
