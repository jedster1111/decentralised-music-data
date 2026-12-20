import { musicBrainzCatalogueId } from '../library/catalogue'
import { collections, type Save } from '../library/library'

export type TrackIndex = ReadonlyMap<string, Save[]>
type TrackRead = { status: 'complete' | 'incomplete'; index: TrackIndex }

export function membershipFor(library: TrackRead, id: string) {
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
