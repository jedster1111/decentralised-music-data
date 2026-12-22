import type { ManagedCollection, Save } from './library'
import { checkSave, readAfterWrite } from './writeChecks'
import type { DeleteSave } from './LibraryWriter'

export async function removeSave(
  kind: ManagedCollection,
  save: Save,
  remove: DeleteSave,
  signal: AbortSignal,
) {
  const check = await checkSave(kind, save, signal)
  if (check.outcome === 'conflict') return check
  const library = await readAfterWrite(kind, () => remove(check.target, signal), signal)
  if (!library) return { outcome: 'uncertain' } as const
  const found = library.saves.find((item) => item.source?.uri === save.source?.uri)
  if (!found) return { outcome: 'verified', library } as const
  if (found.source?.cid !== check.target.cid) return { outcome: 'conflict', library } as const
  return { outcome: 'uncertain' } as const
}
