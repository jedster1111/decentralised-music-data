import { useState } from 'react'
import { collections, type Save } from './library'
import type { ListenerLibrary } from './useListenerLibrary'

export function useRemoval(listener: ListenerLibrary, viewedDid?: string) {
  const [message, setMessage] = useState('')
  const { did, writing } = listener.track
  const available = did && did === viewedDid
  if (message && (!available || writing)) setMessage('')

  function removalFor(save: Save) {
    if (!available || writing || !save.source) return
    const type = save.value.$type
    if (type === collections.artist.$type) return
    const kind = type === collections.track.$type ? 'track' : 'release'
    const remove = listener[kind].removeSave
    if (!remove) return
    return async () => {
      const result = await remove(save)
      if (!result) return
      const label = kind === 'track' ? 'Track' : 'Release'
      setMessage(
        result.outcome === 'verified'
          ? label + ' removed from your public library.'
          : messages[result.outcome],
      )
    }
  }
  return { removalFor, message: available && writing === 'remove' ? 'Removing save…' : message }
}

const messages = {
  conflict: 'This save changed or disappeared. Review the refreshed library.',
  uncertain: 'Removal unconfirmed. Reload your public library before trying again.',
  blocked: 'Couldn’t check this save. No removal sent.',
}
