import type { DeleteTrack } from '../library/removeTrack'
import type { CreateTrack } from '../search/publishTrack'
import { collections } from '../library/library'
import { useEffect, useState } from 'react'
import { createClient, requestedScope, trackScope, updateScope, deleteScope } from './oauth'
import type { UpdateTrack } from '../search/editTrack'
import { testAccount } from './testAccount'

export function useSession() {
  const [client, setClient] = useState<Awaited<ReturnType<typeof createClient>>>()
  const [account, setAccount] = useState<{
    did: string
    scope?: string
    createTrack?: CreateTrack
    updateTrack?: UpdateTrack
    deleteTrack?: DeleteTrack
  }>()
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
        const writers = trackWriters(result.session, scope)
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
    createTrack: account?.createTrack,
    updateTrack: account?.updateTrack,
    deleteTrack: account?.deleteTrack,
    scope: account?.scope,
    busy,
    error,
    toggleSession,
    available: !!client,
  }
}

type Client = Awaited<ReturnType<typeof createClient>>
type Session = NonNullable<Awaited<ReturnType<Client['init']>>>['session']

function trackWriters(session: Session, scope: string) {
  const grants = scope.split(' ')
  const createTrack: CreateTrack = (draft, signal) => write('createRecord', draft, signal)
  const deleteTrack: DeleteTrack = (target, signal) =>
    write('deleteRecord', target, signal, target.cid)
  const updateTrack: UpdateTrack = (edit, signal) => write('putRecord', edit, signal, edit.cid)

  return {
    createTrack: grants.includes(trackScope) ? createTrack : undefined,
    deleteTrack: grants.includes(deleteScope) ? deleteTrack : undefined,
    updateTrack: grants.includes(updateScope) ? updateTrack : undefined,
  }

  async function write(
    method: 'createRecord' | 'putRecord' | 'deleteRecord',
    draft: { rkey: string; value?: unknown },
    signal: AbortSignal,
    swapRecord?: string,
  ) {
    return session.fetchHandler(`/xrpc/com.atproto.repo.${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        repo: session.sub,
        collection: collections.track.$type,
        rkey: draft.rkey,
        record: draft.value,
        swapRecord,
      }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      redirect: 'error',
    })
  }
}
