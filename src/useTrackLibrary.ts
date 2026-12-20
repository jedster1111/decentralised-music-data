import { TID } from '@atproto/common-web'
import { musicBrainzCatalogueId } from './catalogue'
import { useEffect, useState } from 'react'
import { resolveIdentity } from './identity'
import { collections, readSave, type Save } from './library'
import { loadRepository } from './repository'
import type { parseResults } from './musicbrainz'

export type Match = ReturnType<typeof parseResults>['matches'][number]

async function checkTracks(did: string, signal: AbortSignal, candidate?: Match) {
  const identity = await resolveIdentity(did, signal)
  signal.throwIfAborted()
  const { saves, warnings } = await loadRepository(identity, signal, 'track')
  signal.throwIfAborted()
  const index = new Map<string, Save[]>()
  for (const save of saves) {
    if (save.value.$type !== collections.track.$type) continue
    for (const id of save.value.catalogueIds ?? []) {
      const entries = index.get(id) ?? []
      if (!entries.includes(save)) entries.push(save)
      index.set(id, entries)
    }
  }
  const incomplete = warnings.length > 0
  let prepared
  if (candidate && !incomplete && !index.has(musicBrainzCatalogueId(candidate.id))) {
    const rkey = TID.nextStr()
    const { key, value } = readSave('track', rkey, {
      ...candidate.value,
      savedAt: new Date().toISOString(),
    })
    prepared = { id: candidate.id, did, rkey, uri: 'at://' + did + '/' + key, value }
  }
  return { index, incomplete, prepared }
}

type Result = Awaited<ReturnType<typeof checkTracks>>

// Mounted for one search and one session. All visible rows share the same check.
export function useTrackLibrary(did?: string) {
  const [result, setResult] = useState<Result | null>()
  const [request, setRequest] = useState<{ candidate?: Match }>({})

  useEffect(() => {
    if (!did) return
    const controller = new AbortController()
    const { signal } = controller
    void checkTracks(did, signal, request.candidate).then(
      (data) => {
        if (!signal.aborted) setResult(data)
      },
      () => {
        if (!signal.aborted) setResult(null)
      },
    )
    return () => controller.abort()
  }, [did, request])

  function refresh(candidate?: Match) {
    setResult(undefined)
    setRequest({ candidate })
  }

  function discard() {
    if (result?.prepared) setResult({ ...result, prepared: undefined })
    else if (result === undefined && request.candidate) refresh()
  }

  return { result, refresh, discard }
}
