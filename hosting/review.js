import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

const lifetime = 60 * 60 * 1000

function planKey({ run, sha, keyHash }) {
  assert.match(run, /^[1-9]\d{0,19}$/)
  assert.match(sha, /^[a-f0-9]{40}$/)
  assert.match(keyHash, /^[a-f0-9]{64}$/)
  return 'review/' + run + '/1/plan.tfplan'
}

// GitHub passes this value directly between jobs. Only the binary goes to Spaces.
function binding(context, plan, created) {
  assert.ok(Buffer.isBuffer(plan) && plan.length > 0)
  const digest = createHash('sha256')
    .update(JSON.stringify({ context, attempt: 1, created }))
    .update(plan)
    .digest('hex')
  return created + '.' + digest
}

export function savePlan(store, context, plan) {
  try {
    const key = planKey(context)
    const created = Date.now()
    const value = binding(context, plan, created)
    store.put(key, plan)
    return { binding: value, expires: created + lifetime }
  } catch {
    throw new Error('Could not store the private plan')
  }
}

export function openPlan(store, context, value) {
  try {
    assert.match(value, /^[1-9]\d{12}\.[a-f0-9]{64}$/)
    const created = Number(value.split('.')[0])
    const expires = created + lifetime
    const now = Date.now()
    assert.ok(created <= now && now < expires)
    const plan = store.get(planKey(context))
    assert.equal(binding(context, plan, created), value)
    assert.ok(Date.now() < expires)
    return { plan, expires }
  } catch {
    throw new Error('Private plan verification failed')
  }
}
