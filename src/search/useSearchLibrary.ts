import { useMemo, useState } from 'react'
import type { ManagedCollection, RecordValue, Save, Track } from '../library/library'
import { atDraftAddress, prepareSave, type PreparedSave } from '../library/publishSave'
import { indexSaves, membershipFor } from '../library/membership'
import type { Library } from '../library/useLibrary'

export type SaveState = 'saving' | 'blocked' | 'uncertain' | 'conflict' | 'verified' | 'existing'
type Attempt = { draft: PreparedSave; status: SaveState; saves?: Save[] }
type EditState = { id: string; status: Exclude<SaveState, 'existing'>; saves?: Save[] }

type Attempts = Record<string, Attempt | undefined>

function reconcileAttempts(attempts: Attempts, saves: Save[] | undefined) {
  const current: Attempts = {}
  for (const [id, attempt] of Object.entries(attempts)) {
    if (!attempt) continue
    if (attempt.status === 'verified' || attempt.status === 'existing') {
      if (attempt.saves === saves) current[id] = attempt
      continue
    }
    // A later read may find a delayed save. Retire its retry key only for an exact match.
    if (attempt.status === 'uncertain' && saves) {
      const found = atDraftAddress(saves, attempt.draft)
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
export function useSearchLibrary(library: Library, kind: ManagedCollection) {
  const { did, data, loading, error, writing } = library
  const { addSave, changeRelease } = library.actionsFor(kind)
  const [attempts, setAttempts] = useState<Attempts>({})
  const [edit, setEdit] = useState<EditState>()
  const saves = data?.saves
  const index = useMemo(() => indexSaves(kind, saves ?? []), [kind, saves])
  const complete = !!data && !loading && !error && !data.warnings.length
  const [previous, setPrevious] = useState(saves)
  if (saves !== previous) {
    setPrevious(saves)
    if (edit && edit.saves !== saves) setEdit(undefined)
    setAttempts(reconcileAttempts(attempts, saves))
  }

  const canEdit = !!changeRelease && complete

  async function editRelease(id: string, save: Save, release: Track['release']) {
    if (!canEdit || !changeRelease || !statusFor(id).existing?.includes(save)) return
    setEdit({ id, status: 'saving' })
    const result = await changeRelease(save, release)
    if (result) setEdit({ id, status: result.outcome, saves: result.saves })
  }

  async function add(id: string, value: RecordValue) {
    if (!addSave || !statusFor(id).canAdd) return
    const previousAttempt = attempts[id]
    const retry = previousAttempt?.status === 'uncertain'
    const draft = retry ? previousAttempt.draft : prepareSave(kind, did, id, value)
    function report(status: SaveState, currentSaves?: Save[]) {
      const saves = status === 'verified' || status === 'existing' ? currentSaves : undefined
      setAttempts((current) => ({ ...current, [id]: { draft, status, saves } }))
    }
    report('saving')
    setEdit(undefined)
    const result = await addSave(draft)
    if (result)
      report(retry && result.outcome === 'blocked' ? 'uncertain' : result.outcome, result.saves)
  }

  function statusFor(id: string) {
    const attempt = attempts[id]
    const { existing, confirmedAbsent } = membershipFor(
      { index, status: complete ? 'complete' : 'incomplete' },
      id,
    )
    const canAdd = !!addSave && confirmedAbsent && attempt?.status !== 'conflict'
    return { existing, canAdd, attempt }
  }

  return {
    kind,
    incomplete: !!data?.warnings.length,
    saving: !!writing,
    canEdit,
    changeRelease: editRelease,
    edit,
    statusFor,
    add,
  }
}
