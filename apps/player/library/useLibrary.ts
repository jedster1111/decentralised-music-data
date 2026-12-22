import { testAccount } from '../session/testAccount'
import { useContext, useEffect, useState } from 'react'
import { LibraryReaderContext } from '../LibraryReaderContext'
import type { Account } from '../../../shared/useSession'
import type { LibraryResult } from './LibraryReader'
import { useLibraryWrites } from './useLibraryWrites'

export function useLibrary(account?: Account) {
  const reader = useContext(LibraryReaderContext)
  const [data, setData] = useState<LibraryResult>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [request, setRequest] = useState(0)
  const did = account?.did ?? testAccount.did
  const writes = useLibraryWrites(account, loading || error ? undefined : data, setData)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      try {
        const result = await reader.loadLibrary(did, signal)
        if (signal.aborted) return
        if (result.identity.did !== did) throw new Error('Library belongs to another account.')
        setData(result)
      } catch (error) {
        if (!signal.aborted) setError(error instanceof Error ? error.message : String(error))
      } finally {
        if (!signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [did, reader, request])

  function refresh() {
    if (writes.writing) return
    setError('')
    setLoading(true)
    setRequest((current) => current + 1)
  }

  return { did, revision: request, data, loading, error, refresh, ...writes }
}

export type Library = ReturnType<typeof useLibrary>
