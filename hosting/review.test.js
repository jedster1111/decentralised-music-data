import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { openPlan, seal, verifyReview } from './review.js'

const context = {
  run: '123',
  sha: 'a'.repeat(40),
  state: 'old-version',
  bucket: 'state-bucket',
  plans: 'plan-bucket',
  cluster: { team: 'one', version: '1.36.2-do.0', operator: '1.1.1.1' },
}
const plan = Buffer.from([0, 1, 2, 255])
const review = Buffer.from('Private cluster preview\n')
const start = 1770000000000
const end = start + 3600000
const root = 'review/123/1/'
const denied = { message: 'Private plan verification failed' }

function fixture(t) {
  const tmp = tmpdir()
  const env = {
    TMPDIR: tmp,
    TEMP: tmp,
    TMP: tmp,
    PLAN_BUCKET: context.plans,
    AGE_APPLY_RECIPIENT: 'age1aaaa',
    AGE_REVIEW_RECIPIENT: 'age1rrrr',
    AGE_REVIEW_IDENTITY_FILE: resolve('fixture-key'),
    AGE_APPLY_IDENTITY: 'AGE-SECRET-KEY-1AAAA',
  }
  t.mock.property(process, 'env', env)
  const time = { now: start }
  t.mock.method(Date, 'now', () => time.now)
  const rows = new Map()
  const store = {
    put(key, value) {
      const version = 'version-' + rows.size
      rows.set(key, { version, value })
      return version
    },
    get(key, version) {
      const row = rows.get(key)
      assert.equal(version, key.endsWith('receipt.json') ? undefined : row.version)
      return row.value
    },
  }

  // Stand in for age with opaque handles. Keep the inputs in this process.
  const inputs = new Map()
  const calls = []
  t.mock.method(childProcess, 'spawnSync', (tool, args, { input, env: childEnv }) => {
    assert.equal(tool, 'age')
    assert.deepEqual(Object.keys(childEnv), ['PATH', 'SystemRoot'])
    calls.push(args)
    if (args[0] === '-e') {
      const handle = 'ciphertext-' + inputs.size
      inputs.set(handle, input)
      return { status: 0, stdout: Buffer.from(handle) }
    }
    const apply = args[2] === '-'
    if (apply) assert.equal(input.toString(), 'AGE-SECRET-KEY-1AAAA\n')
    const handle = (apply ? readFileSync(args[3]) : input).toString()
    return { status: 0, stdout: inputs.get(handle) }
  })
  const show = (digest) => verifyReview(store, context.run, context.sha, digest)
  return { env, time, rows, store, inputs, calls, show }
}

test('only apply can open the plan, review binds both immutable ciphertext versions', (t) => {
  const { store, rows, show, calls, env } = fixture(t)
  const digest = seal(store, context, plan, review)
  assert.match(digest, /^[a-f0-9]{64}$/)
  assert.deepEqual(
    [...rows.keys()],
    ['plan.age', 'review.age', 'receipt.json'].map((name) => root + name),
  )
  assert.deepEqual(calls, [
    ['-e', '-r', 'age1aaaa'],
    ['-e', '-r', 'age1rrrr', '-r', 'age1aaaa'],
  ])
  const receipt = JSON.parse(rows.get(root + 'receipt.json').value)
  assert.deepEqual(Object.keys(receipt), ['plan', 'review'])
  for (const part of Object.values(receipt)) {
    assert.deepEqual(Object.keys(part), ['version', 'digest'])
    assert.match(part.digest, /^[a-f0-9]{64}$/)
  }
  assert.deepEqual(show(digest), {
    text: review.toString(),
    expires: new Date(end).toISOString(),
    context,
  })
  assert.deepEqual(calls.slice(2), [['-d', '-i', env.AGE_REVIEW_IDENTITY_FILE]])
  assert.deepEqual(openPlan(store, context, digest), { plan, review, expires: end })
  assert.equal(calls.length, 5)
  for (const args of calls.slice(3)) assert.deepEqual(args.slice(0, 3), ['-d', '-i', '-'])
})

test('reject changed receipt or ciphertext before decryption, including on the workstation', (t) => {
  const { store, rows, calls, show } = fixture(t)
  const digest = seal(store, context, plan, review)
  assert.throws(() => show('0'.repeat(64)), denied)
  for (const row of rows.values()) {
    const saved = row.value
    row.value = Buffer.from('private tampered contents')
    assert.throws(() => show(digest), denied)
    assert.throws(() => openPlan(store, context, digest), denied)
    row.value = saved
  }
  assert.equal(calls.length, 2)
})

test('reject other runs, revisions, state versions, buckets, future plans and expired plans', (t) => {
  const { store, show, env, time } = fixture(t)
  const digest = seal(store, context, plan, review)
  for (const change of [
    { run: '456' },
    { cluster: { ...context.cluster, team: 'two' } },
    { sha: 'f'.repeat(40) },
    { state: 'empty' },
    { bucket: 'other' },
    { plans: 'other' },
  ]) {
    assert.throws(() => openPlan(store, { ...context, ...change }, digest), denied)
  }
  assert.throws(() => verifyReview(store, context.run, 'f'.repeat(40), digest), denied)
  for (const now of [start - 1, end]) {
    time.now = now
    assert.throws(() => show(digest), denied)
    assert.throws(() => openPlan(store, context, digest), denied)
  }
  time.now = end - 1
  assert.deepEqual(openPlan(store, context, digest).plan, plan)
  env.PLAN_BUCKET = 'other'
  assert.throws(() => show(digest), denied)
})

test('bind exact plaintext bytes and attempt after decryption', (t) => {
  const { store, inputs, show } = fixture(t)
  const digest = seal(store, context, plan, review)
  inputs.set('ciphertext-0', Buffer.from('changed plan'))
  assert.throws(() => openPlan(store, context, digest), denied)
  const report = JSON.parse(inputs.get('ciphertext-1'))
  for (const change of [{ review: 'YQ==' }, { attempt: 2 }, { expires: end + 1 }]) {
    inputs.set('ciphertext-1', Buffer.from(JSON.stringify({ ...report, ...change })))
    assert.throws(() => show(digest), denied)
  }
})

test('stop on unsafe key setup, missing versions, untrusted terminal controls or CLI diagnostics', (t) => {
  const { store, env, rows, show } = fixture(t)
  const save = () => seal(store, context, plan, review)
  assert.throws(() => seal(store, { ...context, run: '../123' }, plan, review), denied)
  const operator = env.AGE_REVIEW_RECIPIENT
  for (const value of ['age1pq1aaaa', 'age1aaaa', 'bad']) {
    env.AGE_REVIEW_RECIPIENT = value
    assert.throws(save, denied)
  }
  assert.equal(rows.size, 0)
  env.AGE_REVIEW_RECIPIENT = operator
  assert.throws(() => seal({ put: () => 'null' }, context, plan, review), denied)
  const digest = seal(store, context, plan, Buffer.from('preview\x1b[2J'))
  assert.throws(() => show(digest), denied)
  childProcess.spawnSync.mock.mockImplementation(() => ({
    status: 1,
    stderr: Buffer.from('private failure'),
  }))
  assert.throws(save, denied)
  assert.throws(
    () =>
      openPlan(
        {
          get() {
            throw Error('private failure')
          },
        },
        context,
        digest,
      ),
    denied,
  )
})
