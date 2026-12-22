import { useEffect, useRef, useState } from 'react'
import type { Account } from '../../../shared/useSession'
import { collections, type ManagedCollection, type Save, type Track } from './library'
import type { CollectionResult, LibraryResult } from './LibraryReader'
import { repositoryWriter } from './LibraryWriter'
import { editTrack } from './editTrack'
import { publishSave, type PreparedSave } from './publishSave'
import { removeSave } from './removeSave'

type Operation = 'add' | 'edit' | 'remove'

export function useLibraryWrites(
  account: Account | undefined,
  data: LibraryResult | undefined,
  setData: (data: LibraryResult) => void,
) {
  const pending = useRef<AbortController | null>(null)
  const [writing, setWriting] = useState<Operation>()
  useEffect(() => () => pending.current?.abort(), [account?.fetch, account?.scope])

  async function run<Outcome extends string>(
    kind: ManagedCollection,
    operation: Operation,
    write: (signal: AbortSignal) => Promise<{ outcome: Outcome; library?: CollectionResult }>,
  ) {
    if (!account || !data || pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setWriting(operation)
    try {
      const result = await write(controller.signal)
      if (controller.signal.aborted) return
      if (!result.library) return { outcome: result.outcome, saves: data.saves }
      // Verification reads back the whole affected collection, including other clients' changes.
      const others = data.saves.filter((save) => save.value.$type !== collections[kind].$type)
      const saves = [...others, ...result.library.saves]
      setData({ ...data, saves })
      return { outcome: result.outcome, saves }
    } catch {
      if (!controller.signal.aborted) return { outcome: 'blocked', saves: data.saves } as const
    } finally {
      pending.current = null
      setWriting(undefined)
    }
  }

  function actionsFor(kind: ManagedCollection) {
    const { create, update, remove } = account ? repositoryWriter(account, kind) : {}
    return {
      addSave:
        create &&
        ((draft: PreparedSave) =>
          run(kind, 'add', (signal) => publishSave(kind, draft, create, signal))),
      changeRelease:
        update &&
        ((save: Save, release: Track['release']) =>
          run(kind, 'edit', (signal) => editTrack(save, release, update, signal))),
      removeSave:
        data && !writing && remove
          ? (save: Save) => run(kind, 'remove', (signal) => removeSave(kind, save, remove, signal))
          : undefined,
    }
  }

  return { writing, actionsFor }
}
