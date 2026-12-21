import type { ManagedCollection } from '../library/library'
import { entities } from './entities'

export async function developmentSearch(
  kind: ManagedCollection,
  title: string,
  artist: string,
  signal: AbortSignal,
) {
  const path = '/api/' + entities[kind] + 's?'
  const response = await fetch(path + new URLSearchParams({ title, artist }), {
    headers: { 'X-Catalogue-Search': '1' },
    credentials: 'omit',
    redirect: 'error',
    signal,
  })
  const data: unknown = await response.json()
  return { status: response.status, body: data }
}
