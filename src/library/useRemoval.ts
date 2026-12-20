import type { useLibrary } from './useLibrary'
import { useEffect, useRef, useState } from 'react'
import { testAccount } from '../session/testAccount'
import type { Save } from './library'
import type { TrackResult } from './LibraryReader'
import { removeTrack, type DeleteTrack } from './removeTrack'

export type RemovalResult = TrackResult & { removedUri?: string }

export function useRemoval(
  remove: DeleteTrack | undefined,
  { state, updateTracks }: ReturnType<typeof useLibrary>,
) {
  const [publishing, setPublishing] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [tracks, setTracks] = useState<RemovalResult>()
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [remove])

  async function confirm(save: Save) {
    if (!remove || pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    setMessage('')
    try {
      const result = await removeTrack(save, remove, controller.signal)
      if (controller.signal.aborted) return
      if (result.library) {
        updateTracks(testAccount.did, result.library.saves)
        setTracks({
          ...result.library,
          removedUri: result.outcome === 'verified' ? save.source?.uri : undefined,
        })
      }
      setMessage(messages[result.outcome])
    } catch {
      if (!controller.signal.aborted) setMessage('Couldn’t check this save. No removal sent.')
    } finally {
      pending.current = null
      setBusy(false)
    }
  }

  const ownLibrary = state.status === 'ready' && state.data.identity?.did === testAccount.did
  const available = ownLibrary && remove && !publishing
  if (!available && message) setMessage('')
  return {
    onRemove: available && !busy ? confirm : undefined,
    busy,
    message: available && busy ? 'Removing track…' : message,
    tracks,
    setPublishing,
  }
}

const messages = {
  verified: 'Track removed from your public library.',
  conflict: 'This save changed or disappeared. Review the refreshed library.',
  uncertain: 'Removal unconfirmed. Reload your public library before trying again.',
}
