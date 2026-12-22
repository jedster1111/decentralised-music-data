import { useEffect, useState } from 'react'
import { loadCatalogue } from './catalogue'

type Catalogue = Awaited<ReturnType<typeof loadCatalogue>>

export function useCatalogue() {
  const [data, setData] = useState<Catalogue>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [request, setRequest] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    loadCatalogue(signal)
      .then((result) => {
        if (!signal.aborted) setData(result)
      })
      .catch(() => {
        if (!signal.aborted) setError('Couldn’t read the public catalogue. Refresh to try again.')
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [request])

  function refresh() {
    setLoading(true)
    setError('')
    setRequest((current) => current + 1)
  }
  return { data, loading, error, refresh }
}
