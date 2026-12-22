import type { ManagedCollection, Save } from './library'

type LibraryIdentity = { did: string; handle?: string; pds?: string }
export type LibraryData = { saves: Save[]; warnings: string[] }
export type LibraryResult = LibraryData & { identity: LibraryIdentity }
export type CollectionResult = { saves: Save[]; status: 'complete' | 'incomplete' }

export interface LibraryReader {
  loadLibrary(did: string, signal: AbortSignal): Promise<LibraryResult>
  loadCollection(
    did: string,
    kind: ManagedCollection,
    signal: AbortSignal,
  ): Promise<CollectionResult>
}
