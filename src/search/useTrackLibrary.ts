import type { TrackResult } from '../library/LibraryReader'
import { useContext, useEffect, useState, useRef } from 'react'
import { LibraryReaderContext } from '../LibraryReaderContext'
import type { Save, Track } from '../library/library'
import { editTrack } from './editTrack'
import { testAccount } from '../session/testAccount'
import { prepareTrack, publishTrack, type PreparedTrack } from './publishTrack'
import { membershipFor, withTrackIndex, type TrackRead } from './trackMembership'
import type { TrackWriters } from '../library/TrackWriter'
import type { RemovalResult } from '../library/useRemoval'

export type TrackLibraryOptions = Pick<TrackWriters, 'createTrack' | 'updateTrack'> & {
  did?: string
  afterRemoval?: RemovalResult
  removing?: boolean
  onPublishingChange?: (busy: boolean) => void
  onTracksRead?: (did: string, saves: Save[]) => void
}

type LibraryState = { status: 'signedOut' | 'checking' | 'failed' } | TrackRead

export type SaveState = 'saving' | 'blocked' | 'uncertain' | 'conflict' | 'verified' | 'existing'
type Attempt = { draft: PreparedTrack; status: SaveState }
type EditState = { id: string; status: Exclude<SaveState, 'existing'> }

// TrackRows is keyed by account and mounted for one search. All rows share this check.
export function useTrackLibrary({
  did,
  createTrack,
  updateTrack,
  onTracksRead,
  afterRemoval,
  removing,
  onPublishingChange,
}: TrackLibraryOptions) {
  const reader = useContext(LibraryReaderContext)
  const [state, setState] = useState<LibraryState>(
    did ? { status: 'checking' } : { status: 'signedOut' },
  )
  const [attempts, setAttempts] = useState<Record<string, Attempt | undefined>>({})
  const [edit, setEdit] = useState<EditState>()
  // Apply a fresh repository snapshot to an already open search, keeping release selections.
  const [lastRemoval, setLastRemoval] = useState(afterRemoval)
  if (afterRemoval && afterRemoval !== lastRemoval) {
    setLastRemoval(afterRemoval)
    setState(withTrackIndex(afterRemoval))
    setEdit(undefined)
    setAttempts(
      Object.fromEntries(
        Object.entries(attempts).filter(
          ([, attempt]) =>
            attempt &&
            attempt.draft.uri !== afterRemoval.removedUri &&
            attempt.status !== 'verified' &&
            attempt.status !== 'existing',
        ),
      ),
    )
  }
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

  function showLibrary(library: TrackResult, account: string) {
    setState(withTrackIndex(library))
    onTracksRead?.(account, library.saves)
  }

  async function runWrite(write: (signal: AbortSignal) => Promise<void>) {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    onPublishingChange?.(true)
    try {
      await write(controller.signal)
    } finally {
      pending.current = null
      onPublishingChange?.(false)
    }
  }

  const canEdit = did === testAccount.did && !!updateTrack && state.status === 'complete'

  async function changeRelease(id: string, save: Save, release: Track['release']) {
    if (!canEdit || !updateTrack || !statusFor(id).existing?.includes(save)) return
    await runWrite(async (signal) => {
      setEdit({ id, status: 'saving' })
      try {
        const result = await editTrack(save, release, updateTrack, signal)
        if (signal.aborted) return
        setEdit({ id, status: result.outcome })
        if (result.library) showLibrary(result.library, testAccount.did)
      } catch {
        setEdit({ id, status: 'blocked' })
      }
    })
  }

  async function add(id: string, value: Track) {
    if (!did || !createTrack || !statusFor(id).canAdd) return
    const previous = attempts[id]
    const retry = previous?.status === 'uncertain'
    const draft = retry ? previous.draft : prepareTrack(did, id, value)
    function report(status: SaveState) {
      setAttempts({ ...attempts, [id]: { draft, status } })
    }
    await runWrite(async (signal) => {
      report('saving')
      setEdit(undefined)
      try {
        const result = await publishTrack(draft, createTrack, signal)
        if (signal.aborted) return
        report(result.outcome)
        if (result.library) showLibrary(result.library, did)
      } catch {
        report(retry ? 'uncertain' : 'blocked')
      }
    })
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
    saving:
      !!removing ||
      edit?.status === 'saving' ||
      Object.values(attempts).some((attempt) => attempt?.status === 'saving'),
    canEdit,
    changeRelease,
    edit,
    statusFor,
    add,
  }
}
