import { useState } from 'react'
import { collections, type Save } from './library'
import type { ListenerLibrary } from './useListenerLibrary'

export function useRemoval(listener: ListenerLibrary) {
  const [message, setMessage] = useState('')
  const { writing } = listener.track
  if (message && writing) setMessage('')

  function removalFor(save: Save) {
    if (writing || !save.source) return
    const collection = Object.values(listener).find(
      ({ kind }) => collections[kind].$type === save.value.$type,
    )
    const remove = collection?.removeSave
    if (!remove) return
    return async () => {
      const result = await remove(save)
      if (!result) return
      const { kind } = collection
      const label = kind[0].toUpperCase() + kind.slice(1)
      setMessage(
        result.outcome === 'verified'
          ? label + ' removed from your public library.'
          : messages[result.outcome],
      )
    }
  }
  return { removalFor, message: writing === 'remove' ? 'Removing save…' : message }
}

const messages = {
  conflict: 'This save changed or disappeared. Review the refreshed library.',
  uncertain: 'Removal unconfirmed. Reload your public library before trying again.',
  blocked: 'Couldn’t check this save. No removal sent.',
}
