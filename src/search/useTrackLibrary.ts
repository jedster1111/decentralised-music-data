import { useEffect, useState } from 'react'
import type { Save, Track } from '../library/library'
import { atDraftAddress, prepareTrack, type PreparedTrack } from '../library/publishTrack'
import { membershipFor } from '../library/trackMembership'
import type { ListenerLibrary } from '../library/useListenerLibrary'

export type SaveState = 'saving' | 'blocked' | 'uncertain' | 'conflict' | 'verified' | 'existing'
type Attempt = { draft: PreparedTrack; status: SaveState; revision?: number }
type EditState = { id: string; status: Exclude<SaveState, 'existing'>; revision?: number }

type Attempts = Record<string, Attempt | undefined>

function reconcileAttempts(
  attempts: Attempts,
  { tracks, revision }: Pick<ListenerLibrary, 'tracks' | 'revision'>,
) {
  const current: Attempts = {}
  for (const [id, attempt] of Object.entries(attempts)) {
    if (!attempt) continue
    if (attempt.status === 'verified' || attempt.status === 'existing') {
      if (attempt.revision === revision) current[id] = attempt
      continue
    }
    // A later read may find a delayed save. Retire its retry key only for an exact match.
    if (attempt.status === 'uncertain' && tracks) {
      const found = atDraftAddress(tracks.saves, attempt.draft)
      if (found === 'verified') continue
      if (found === 'conflict') {
        current[id] = { ...attempt, status: 'conflict' }
        continue
      }
    }
    current[id] = attempt
  }
  return current
}

// Keep feedback and retry details local to one search. Membership belongs to the listener.
export function useTrackLibrary({
  did,
  tracks,
  revision,
  status,
  refreshTracks,
  writing,
  addTrack,
  changeRelease,
}: ListenerLibrary) {
  const [attempts, setAttempts] = useState<Attempts>({})
  const [edit, setEdit] = useState<EditState>()
  useEffect(() => {
    void refreshTracks()
  }, [refreshTracks])

  const [previous, setPrevious] = useState(tracks)
  if (tracks !== previous) {
    setPrevious(tracks)
    if (edit && edit.revision !== revision) setEdit(undefined)
    setAttempts(reconcileAttempts(attempts, { tracks, revision }))
  }

  const canEdit = !!changeRelease && status === 'complete'

  async function editRelease(id: string, save: Save, release: Track['release']) {
    if (!canEdit || !changeRelease || !statusFor(id).existing?.includes(save)) return
    setEdit({ id, status: 'saving' })
    const result = await changeRelease(save, release)
    if (result) setEdit({ id, status: result.outcome, revision: result.revision })
  }

  async function add(id: string, value: Track) {
    if (!did || !addTrack || !statusFor(id).canAdd) return
    const previous = attempts[id]
    const retry = previous?.status === 'uncertain'
    const draft = retry ? previous.draft : prepareTrack(did, id, value)
    function report(status: SaveState, revision?: number) {
      setAttempts((current) => ({ ...current, [id]: { draft, status, revision } }))
    }
    report('saving')
    setEdit(undefined)
    const result = await addTrack(draft)
    if (result)
      report(retry && result.outcome === 'blocked' ? 'uncertain' : result.outcome, result.revision)
  }

  function statusFor(id: string) {
    const attempt = attempts[id]
    if (!tracks || status === 'failed' || status === 'checking')
      return { existing: undefined, canAdd: false, attempt }
    const { existing, confirmedAbsent } = membershipFor(tracks, id)
    const canAdd = !!addTrack && confirmedAbsent && attempt?.status !== 'conflict'
    return { existing, canAdd, attempt }
  }

  return {
    status,
    refresh: refreshTracks,
    saving: !!writing,
    canEdit,
    changeRelease: editRelease,
    edit,
    statusFor,
    add,
  }
}
