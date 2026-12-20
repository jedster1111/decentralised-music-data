import { useEffect, useRef, useState } from 'react'
import type { ManagedCollection, Save, Track } from './library'
import type { CollectionResult } from './LibraryReader'
import type { LibraryWriters } from './LibraryWriter'
import { editTrack } from './editTrack'
import { publishSave, type PreparedSave } from './publishSave'
import { removeSave } from './removeSave'

type Operation = 'add' | 'edit' | 'remove'

export function useLibraryWrites(writers: LibraryWriters) {
  const { track, release, artist, updateTrack } = writers
  const pending = useRef<AbortController | null>(null)
  const [writing, setWriting] = useState<Operation>()
  useEffect(
    () => () => pending.current?.abort(),
    [
      track?.create,
      track?.remove,
      release?.create,
      release?.remove,
      artist?.create,
      artist?.remove,
      updateTrack,
    ],
  )

  async function run<Outcome extends string>(
    accept: (result: CollectionResult) => number,
    operation: Operation,
    write: (signal: AbortSignal) => Promise<{ outcome: Outcome; library?: CollectionResult }>,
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

  return function forCollection(
    kind: ManagedCollection,
    accept: (result: CollectionResult) => number,
  ) {
    const { create, remove } = writers[kind] ?? {}
    return {
      writing,
      addSave:
        create &&
        ((draft: PreparedSave) =>
          run(accept, 'add', (signal) => publishSave(kind, draft, create, signal))),
      changeRelease:
        kind === 'track' && updateTrack
          ? (save: Save, release: Track['release']) =>
              run(accept, 'edit', (signal) => editTrack(save, release, updateTrack, signal))
          : undefined,
      removeSave:
        remove &&
        ((save: Save) => run(accept, 'remove', (signal) => removeSave(kind, save, remove, signal))),
    }
  }
}
