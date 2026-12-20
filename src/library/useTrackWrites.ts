import { useEffect, useRef, useState } from 'react'
import type { Save, Track } from './library'
import type { TrackResult } from './LibraryReader'
import type { TrackWriters } from './TrackWriter'
import { editTrack } from './editTrack'
import { publishTrack, type PreparedTrack } from './publishTrack'
import { removeTrack } from './removeTrack'

type Operation = 'add' | 'edit' | 'remove'

export function useTrackWrites(
  { createTrack, updateTrack, deleteTrack }: TrackWriters,
  accept: (tracks: TrackResult) => number,
) {
  const pending = useRef<AbortController | null>(null)
  const [writing, setWriting] = useState<Operation>()
  useEffect(() => () => pending.current?.abort(), [createTrack, updateTrack, deleteTrack])

  async function run<Outcome extends string>(
    operation: Operation,
    write: (signal: AbortSignal) => Promise<{ outcome: Outcome; library?: TrackResult }>,
  ) {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setWriting(operation)
    try {
      const result = await write(controller.signal)
      if (controller.signal.aborted) return
      return { outcome: result.outcome, revision: result.library && accept(result.library) }
    } catch {
      if (!controller.signal.aborted) return { outcome: 'blocked', revision: undefined } as const
    } finally {
      pending.current = null
      setWriting(undefined)
    }
  }

  return {
    writing,
    addTrack:
      createTrack &&
      ((draft: PreparedTrack) => run('add', (signal) => publishTrack(draft, createTrack, signal))),
    changeRelease:
      updateTrack &&
      ((save: Save, release: Track['release']) =>
        run('edit', (signal) => editTrack(save, release, updateTrack, signal))),
    removeTrack:
      deleteTrack &&
      ((save: Save) => run('remove', (signal) => removeTrack(save, deleteTrack, signal))),
  }
}
