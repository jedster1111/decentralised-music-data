import { musicBrainzCatalogueId } from '../library/catalogue'
import { collections, type Save } from '../library/library'
import type { TrackResult } from '../library/LibraryReader'

export type TrackIndex = ReadonlyMap<string, Save[]>
export type TrackRead = TrackResult & { index: TrackIndex }

export function withTrackIndex(result: TrackResult): TrackRead {
  return { ...result, index: indexTracks(result.saves) }
}

export function membershipFor(library: Pick<TrackRead, 'status' | 'index'>, id: string) {
  const existing = library.index.get(musicBrainzCatalogueId(id))
  return { existing, confirmedAbsent: library.status === 'complete' && !existing }
}

export function indexTracks(saves: readonly Save[]): TrackIndex {
  const index = new Map<string, Save[]>()
  for (const save of saves) {
    if (save.value.$type !== collections.track.$type) continue
    for (const id of save.value.catalogueIds ?? []) {
      const entries = index.get(id) ?? []
      if (!entries.includes(save)) entries.push(save)
      index.set(id, entries)
    }
  }

  return index
}
