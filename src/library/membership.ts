import { musicBrainzCatalogueId } from './catalogue'
import { collections, type ManagedCollection, type Save } from './library'
import type { CollectionResult } from './LibraryReader'

export type SaveIndex = ReadonlyMap<string, Save[]>
export type CollectionRead = CollectionResult & { index: SaveIndex }

export function withIndex(kind: ManagedCollection, result: CollectionResult): CollectionRead {
  return { ...result, index: indexSaves(kind, result.saves) }
}

export function membershipFor(library: Pick<CollectionRead, 'status' | 'index'>, id: string) {
  const existing = library.index.get(musicBrainzCatalogueId(id))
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
