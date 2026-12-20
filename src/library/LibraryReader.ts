import type { Save } from './library'

type LibraryIdentity = { did: string; handle?: string; pds?: string }
export type LibraryData = { saves: Save[]; identity?: LibraryIdentity; warnings: string[] }
export type LibraryResult = LibraryData & { identity: LibraryIdentity }
export type TrackResult = { saves: Save[]; status: 'complete' | 'incomplete' }

export interface LibraryReader {
  loadLibrary(input: string, signal: AbortSignal): Promise<LibraryResult>
  loadTracks(did: string, signal: AbortSignal): Promise<TrackResult>
}
