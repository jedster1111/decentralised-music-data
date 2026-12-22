import { isRecordingUri, musicBrainzCatalogueId } from '../../../shared/identifiers'
import { collections, type ManagedCollection, type Save } from './library'
import type { CollectionResult } from './LibraryReader'

export type SaveIndex = ReadonlyMap<string, Save[]>
type IndexedCollection = Pick<CollectionResult, 'status'> & { index: SaveIndex }

// Search supplies a bare MusicBrainz UUID. Artist catalogues supply the full AT URI.
export function membershipId(id: string) {
  return isRecordingUri(id) ? id : musicBrainzCatalogueId(id)
}

export function membershipFor(library: IndexedCollection, id: string) {
  const existing = library.index.get(membershipId(id))
  return { existing, confirmedAbsent: library.status === 'complete' && !existing }
}

export function indexSaves(kind: ManagedCollection, saves: readonly Save[]): SaveIndex {
  const index = new Map<string, Save[]>()
  for (const save of saves) {
    if (save.value.$type !== collections[kind].$type) continue
    for (const id of save.value.catalogueIds ?? []) {
      const entries = index.get(id) ?? []
      if (!entries.includes(save)) entries.push(save)
      index.set(id, entries)
    }
  }

  return index
}
