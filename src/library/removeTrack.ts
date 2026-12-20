import type { Save } from './library'
import { checkTrack, readAfterWrite } from './trackWrites'
import type { DeleteTrack } from './TrackWriter'

export async function removeTrack(save: Save, remove: DeleteTrack, signal: AbortSignal) {
  const check = await checkTrack(save, signal)
  if (check.outcome === 'conflict') return check
  const library = await readAfterWrite(() => remove(check.target, signal), signal)
  if (!library) return { outcome: 'uncertain' } as const
  const found = library.saves.find((item) => item.source?.uri === save.source?.uri)
  if (!found) return { outcome: 'verified', library } as const
  if (found.source?.cid !== check.target.cid) return { outcome: 'conflict', library } as const
  return { outcome: 'uncertain' } as const
}
