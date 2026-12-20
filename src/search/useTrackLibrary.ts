import { useContext, useEffect, useState, useRef } from 'react'
import { LibraryReaderContext } from '../LibraryReaderContext'
import type { Track } from '../library/library'
import { prepareTrack, publishTrack, type PreparedTrack } from './publishTrack'
import { membershipFor, withTrackIndex, type TrackRead } from './trackMembership'
import type { SearchAccount } from './TrackSearch'

type LibraryState = { status: 'signedOut' | 'checking' | 'failed' } | TrackRead

export type SaveState = 'saving' | 'blocked' | 'uncertain' | 'conflict' | 'verified' | 'existing'
type Attempt = { draft: PreparedTrack; status: SaveState }

// TrackRows is keyed by account and mounted for one search. All rows share this check.
export function useTrackLibrary(
  { did, createTrack, onTracksRead }: SearchAccount,
  setPublishing: (busy: boolean) => void = () => {},
) {
  const reader = useContext(LibraryReaderContext)
  const [state, setState] = useState<LibraryState>(
    did ? { status: 'checking' } : { status: 'signedOut' },
  )
  const [attempts, setAttempts] = useState<Record<string, Attempt | undefined>>({})
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])

  useEffect(() => {
    if (!did || state.status !== 'checking') return
    const controller = new AbortController()
    const { signal } = controller
    void reader.loadTracks(did, signal).then(
      (result) => {
        if (!signal.aborted) setState(withTrackIndex(result))
      },
      () => {
        if (!signal.aborted) setState({ status: 'failed' })
      },
    )
    return () => controller.abort()
  }, [did, state.status, reader])

  function showLibrary(library: TrackRead, account: string) {
    setState(library)
    onTracksRead?.(account, library.saves)
  }

  async function add(id: string, value: Track) {
    if (!did || !createTrack || pending.current || !statusFor(id).canAdd) return
    const previous = attempts[id]
    const retry = previous?.status === 'uncertain'
    const draft = retry ? previous.draft : prepareTrack(did, id, value)
    const controller = new AbortController()
    pending.current = controller
    setPublishing(true)
    function report(status: SaveState) {
      setAttempts({ ...attempts, [id]: { draft, status } })
    }
    report('saving')
    try {
      const result = await publishTrack(draft, createTrack, controller.signal)
      if (controller.signal.aborted) return
      report(result.outcome)
      if (result.library) showLibrary(result.library, did)
    } catch {
      report(retry ? 'uncertain' : 'blocked')
    } finally {
      pending.current = null
      setPublishing(false)
    }
  }

  function statusFor(id: string) {
    const attempt = attempts[id]
    if (!('index' in state)) return { existing: undefined, canAdd: false, attempt }
    const { existing, confirmedAbsent } = membershipFor(state, id)
    const canAdd = !!createTrack && confirmedAbsent && attempt?.status !== 'conflict'
    return { existing, canAdd, attempt }
  }

  return {
    status: state.status,
    refresh: () => setState({ status: 'checking' }),
    saving: Object.values(attempts).some((attempt) => attempt?.status === 'saving'),
    statusFor,
    add,
  }
}
