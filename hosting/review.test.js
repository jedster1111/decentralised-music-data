import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openPlan, savePlan } from './review.js'

const context = {
  run: '123',
  sha: 'a'.repeat(40),
  state: 'empty',
  bucket: 'state-bucket',
  plans: 'plan-bucket',
  keyHash: 'b'.repeat(64),
  cluster: { team: 'one', version: '1.36.2-do.0', operator: '1.1.1.1' },
}
const plan = Buffer.from([0, 1, 2, 255])
const key = 'review/123/1/plan.tfplan'
const start = 1770000000000
const end = start + 3600000
const denied = { message: 'Private plan verification failed' }

function fixture(t) {
  const clock = t.mock.method(Date, 'now', () => start)
  const put = t.mock.fn()
  const get = t.mock.fn(() => Buffer.from(plan))
  const saved = savePlan({ put }, context, plan)
  return { ...saved, clock, put, get }
}

test('store one binary and accept its original bytes for one hour', (t) => {
  const { binding, expires, clock, put, get } = fixture(t)
  assert.match(binding, /^1770000000000\.[a-f0-9]{64}$/)
  assert.equal(expires, end)
  assert.deepEqual(
    put.mock.calls.map((call) => call.arguments),
    [[key, plan]],
  )
  clock.mock.mockImplementation(() => end - 1)
  assert.deepEqual(openPlan({ get }, context, binding), { plan, expires })
  assert.deepEqual(
    get.mock.calls.map((call) => call.arguments),
    [[key]],
  )
})

test('reject changed settings, state key, timestamp or binary', (t) => {
  const { binding, get } = fixture(t)
  for (const change of [
    { run: '456' },
    { cluster: { ...context.cluster, team: 'two' } },
    { sha: 'f'.repeat(40) },
    { state: 'changed' },
    { bucket: 'other' },
    { plans: 'other' },
    { keyHash: 'd'.repeat(64) },
  ]) {
    assert.throws(() => openPlan({ get }, { ...context, ...change }, binding), denied)
  }
  const changedTime = binding.replace(String(start), String(start - 1))
  assert.throws(() => openPlan({ get }, context, changedTime), denied)
  assert.throws(() => openPlan({ get: () => Buffer.from('changed') }, context, binding), denied)
})

test('reject malformed or stale approvals before download and expiry during download', (t) => {
  const { binding, clock, get } = fixture(t)
  for (const bad of [undefined, binding + '0', 'private', '0.' + 'a'.repeat(64)]) {
    assert.throws(() => openPlan({ get }, context, bad), denied)
  }
  for (const now of [start - 1, end]) {
    clock.mock.mockImplementation(() => now)
    assert.throws(() => openPlan({ get }, context, binding), denied)
  }
  assert.equal(get.mock.callCount(), 0)
  clock.mock.mockImplementationOnce(() => start)
  assert.throws(() => openPlan({ get }, context, binding), denied)
  assert.equal(get.mock.callCount(), 1)
})

test('invalid inputs stop before storage and private diagnostics stay private', (t) => {
  const fail = t.mock.fn(() => {
    throw new Error('private message')
  })
  const save = (config, bytes) => savePlan({ put: fail }, config, bytes)
  assert.throws(() => save({ ...context, run: '../123' }, plan))
  assert.throws(() => save({ ...context, keyHash: undefined }, plan))
  assert.throws(() => save(context, Buffer.alloc(0)))
  assert.equal(fail.mock.callCount(), 0)
  assert.throws(() => save(context, plan), { message: 'Could not store the private plan' })
  const { binding } = fixture(t)
  assert.throws(() => openPlan({ get: fail }, context, binding), denied)
  assert.equal(fail.mock.callCount(), 2)
})
