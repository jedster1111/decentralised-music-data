import type { Track } from './library'

export type NewTrack = { rkey: string; value: Track }
type TrackTarget = { rkey: string; cid: string }

// Sending a request does not confirm a change. The caller verifies it by public readback.
export type CreateTrack = (track: NewTrack, signal: AbortSignal) => Promise<void>
export type UpdateTrack = (
  edit: TrackTarget & { value: Track },
  signal: AbortSignal,
) => Promise<void>
export type DeleteTrack = (target: TrackTarget, signal: AbortSignal) => Promise<void>

export type TrackWriters = {
  createTrack?: CreateTrack
  updateTrack?: UpdateTrack
  deleteTrack?: DeleteTrack
}
