import { useState } from 'react'
import type { Save } from './library'
import type { ListenerLibrary } from './useListenerLibrary'

export function useRemoval(
  { did, writing, removeTrack }: Pick<ListenerLibrary, 'did' | 'writing' | 'removeTrack'>,
  viewedDid?: string,
) {
  const [message, setMessage] = useState('')
  const available = did && did === viewedDid && removeTrack
  if (message && (!available || writing)) setMessage('')

  async function confirm(save: Save) {
    if (!removeTrack) return
    const result = await removeTrack(save)
    if (result) setMessage(messages[result.outcome])
  }

  return {
    onRemove: available && !writing ? confirm : undefined,
    message: available && writing === 'remove' ? 'Removing track…' : message,
  }
}

const messages = {
  verified: 'Track removed from your public library.',
  conflict: 'This save changed or disappeared. Review the refreshed library.',
  uncertain: 'Removal unconfirmed. Reload your public library before trying again.',
  blocked: 'Couldn’t check this save. No removal sent.',
}
