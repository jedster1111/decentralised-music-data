import { useEffect, useState } from 'react'
import type { RecordValue, Save, Track } from '../library/library'
import { atDraftAddress, prepareSave, type PreparedSave } from '../library/publishSave'
import { membershipFor } from '../library/membership'
import type { ListenerCollection } from '../library/useListenerLibrary'

export type SaveState = 'saving' | 'blocked' | 'uncertain' | 'conflict' | 'verified' | 'existing'
type Attempt = { draft: PreparedSave; status: SaveState; revision?: number }
type EditState = { id: string; status: Exclude<SaveState, 'existing'>; revision?: number }

type Attempts = Record<string, Attempt | undefined>

function reconcileAttempts(
  attempts: Attempts,
  { items, revision }: Pick<ListenerCollection, 'items' | 'revision'>,
) {
  const current: Attempts = {}
  for (const [id, attempt] of Object.entries(attempts)) {
    if (!attempt) continue
    if (attempt.status === 'verified' || attempt.status === 'existing') {
      if (attempt.revision === revision) current[id] = attempt
      continue
    }
    // A later read may find a delayed save. Retire its retry key only for an exact match.
    if (attempt.status === 'uncertain' && items) {
      const found = atDraftAddress(items.saves, attempt.draft)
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
export function useSearchLibrary({
  kind,
  did,
  items,
  revision,
  status,
  refreshItems,
  writing,
  addSave,
  changeRelease,
}: ListenerCollection) {
  const [attempts, setAttempts] = useState<Attempts>({})
  const [edit, setEdit] = useState<EditState>()
  useEffect(() => {
    void refreshItems()
  }, [refreshItems])

  const [previous, setPrevious] = useState(items)
  if (items !== previous) {
    setPrevious(items)
    if (edit && edit.revision !== revision) setEdit(undefined)
    setAttempts(reconcileAttempts(attempts, { items, revision }))
  }

  const canEdit = !!changeRelease && status === 'complete'

  async function editRelease(id: string, save: Save, release: Track['release']) {
    if (!canEdit || !changeRelease || !statusFor(id).existing?.includes(save)) return
    setEdit({ id, status: 'saving' })
    const result = await changeRelease(save, release)
    if (result) setEdit({ id, status: result.outcome, revision: result.revision })
  }

  async function add(id: string, value: RecordValue) {
    if (!did || !addSave || !statusFor(id).canAdd) return
    const previous = attempts[id]
    const retry = previous?.status === 'uncertain'
    const draft = retry ? previous.draft : prepareSave(kind, did, id, value)
    function report(status: SaveState, revision?: number) {
      setAttempts((current) => ({ ...current, [id]: { draft, status, revision } }))
    }
    report('saving')
    setEdit(undefined)
    const result = await addSave(draft)
    if (result)
      report(retry && result.outcome === 'blocked' ? 'uncertain' : result.outcome, result.revision)
  }

  function statusFor(id: string) {
    const attempt = attempts[id]
    if (!items || status === 'failed' || status === 'checking')
      return { existing: undefined, canAdd: false, attempt }
    const { existing, confirmedAbsent } = membershipFor(items, id)
    const canAdd = !!addSave && confirmedAbsent && attempt?.status !== 'conflict'
    return { existing, canAdd, attempt }
  }

  return {
    kind,
    status,
    refresh: refreshItems,
    saving: !!writing,
    canEdit,
    changeRelease: editRelease,
    edit,
    statusFor,
    add,
  }
}
