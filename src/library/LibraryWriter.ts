import type { ManagedCollection, RecordValue, Track } from './library'

export type NewSave = { rkey: string; value: RecordValue }
type SaveTarget = { rkey: string; cid: string }

// Sending a request does not confirm a change. The caller verifies it by public readback.
export type CreateSave = (save: NewSave, signal: AbortSignal) => Promise<void>
export type UpdateTrack = (
  edit: SaveTarget & { value: Track },
  signal: AbortSignal,
) => Promise<void>
export type DeleteSave = (target: SaveTarget, signal: AbortSignal) => Promise<void>

export type CollectionWriters = { create?: CreateSave; remove?: DeleteSave }
export type LibraryWriters = Partial<Record<ManagedCollection, CollectionWriters>> & {
  updateTrack?: UpdateTrack
}
