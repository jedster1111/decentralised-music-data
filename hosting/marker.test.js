import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { rehearse } from './marker.js'

const hash = (value) => createHash('sha256').update(value).digest('hex')
const receipt = hash('opaque receipt')
const plan = Buffer.from('private saved binary')
const text = Buffer.from('private marker preview')
const run = '1234567'
const sha = 'f'.repeat(40)

function scenario(mode, initial = 'v1') {
  const env = {
    GITHUB_ACTIONS: 'true',
    RUNNER_ENVIRONMENT: 'github-hosted',
    GITHUB_REF: 'refs/heads/main',
    GITHUB_REPOSITORY: 'jedster1111/decentralised-music-data',
    GITHUB_EVENT_NAME: 'workflow_dispatch',
    GITHUB_SHA: sha,
    REVISION: sha,
    GITHUB_RUN_ATTEMPT: '1',
    GITHUB_RUN_ID: run,
    AWS_SSE_CUSTOMER_KEY: Buffer.alloc(32, 1).toString('base64'),
    STATE_BUCKET: 'fixture-state',
    PLAN_BUCKET: 'fixture-plan',
    FIRST_USE: String(initial === 'empty'),
    APPLIED: hash(initial),
    RECEIPT: receipt,
  }
  const marker = {
    address: 'terraform_data.marker',
    provider_name: 'terraform.io/builtin/terraform',
    change: { actions: [initial === 'empty' ? 'create' : 'update'], after: { input: run } },
  }
  const versions = [initial, initial, 'v2']
  const calls = []
  let tips = 0
  const tools = {
    tip() {
      tips++
    },
    snapshot() {
      const state = versions.shift()
      return state === 'v2'
        ? { state, locks: ['held'], released: 'released' }
        : { state, locks: [] }
    },
    terraform(args) {
      calls.push(args)
      const json = { terraform_version: '1.17.3', resource_changes: [marker] }
      const stdout = args.includes('-json') ? Buffer.from(JSON.stringify(json)) : text
      return { status: args[0] === 'plan' && mode === 'plan' ? 2 : 0, stdout }
    },
    read: () => plan,
    write: (bytes) => assert.deepEqual(bytes, plan),
    seal(_, context, bytes, review) {
      assert.equal(context.state, initial)
      assert.deepEqual(bytes, plan)
      assert.deepEqual(review, text)
      return receipt
    },
    openPlan(_, context, digest) {
      assert.equal(digest, receipt)
      assert.deepEqual(context, {
        run,
        sha,
        state: initial,
        keyHash: hash(Buffer.alloc(32, 1)),
        bucket: 'fixture-state',
        plans: 'fixture-plan',
      })
      return { plan, review: text, expires: Date.now() + 60000 }
    },
  }
  return {
    env,
    tools,
    marker,
    versions,
    calls,
    tips: () => tips,
    execute: () => rehearse(mode, env, () => tools),
  }
}

test('first and subsequent rehearsals only apply the exact reviewed marker with a lock', () => {
  for (const initial of ['empty', 'v1']) {
    const create = scenario('plan', initial)
    assert.equal(create.execute(), 'receipt=' + receipt)
    assert.equal(create.calls[0][0], 'init')
    assert.ok(create.calls[1].includes('-lock=false'))
    const apply = scenario('apply', initial)
    assert.equal(apply.execute(), 'applied=' + hash('v2'))
    assert.equal(apply.tips(), 2)
    assert.deepEqual(
      apply.calls.map(([command]) => command),
      ['init', 'show', 'show', 'apply'],
    )
    assert.ok(apply.calls.at(-1).includes('-lock=true'))
    assert.equal(apply.calls.at(-1).at(-1), 'marker.tfplan')
    const recheck = scenario('recheck', 'v2')
    assert.equal(recheck.execute(), undefined)
    assert.deepEqual(
      recheck.calls.map(([command]) => command),
      ['init', 'plan'],
    )
  }
})

test('untrusted run metadata fails before accessing any backend', () => {
  for (const change of [
    { GITHUB_ACTIONS: undefined },
    { RUNNER_DEBUG: '1' },
    { GITHUB_RUN_ATTEMPT: '2' },
    { GITHUB_REF: 'refs/pull/12/merge' },
    { GITHUB_EVENT_NAME: 'pull_request' },
    { REVISION: 'a'.repeat(40) },
    { GITHUB_REPOSITORY: 'fork/example' },
    { PLAN_BUCKET: 'fixture-state' },
  ]) {
    const { env, execute, calls } = scenario('plan')
    Object.assign(env, change)
    assert.throws(execute)
    assert.equal(calls.length, 0)
  }
})

test('block state resets, drift, expired reviews, mismatches and loss of main', () => {
  for (const change of [
    ({ env }) => (env.FIRST_USE = 'true'),
    ({ tools }) =>
      (tools.tip = () => {
        throw Error('changed tip')
      }),
    ({ versions }) => (versions[1] = 'new-version'),
    ({ tools }) => (tools.openPlan = () => ({ plan, review: text, expires: Date.now() - 1 })),
    ({ tools }) =>
      (tools.openPlan = () => ({
        plan,
        review: Buffer.from('changed'),
        expires: Date.now() + 60000,
      })),
    ({ marker }) => (marker.change.actions = ['delete', 'create']),
    ({ marker }) => (marker.address = 'terraform_data.other'),
    ({ marker }) => (marker.change.after.input = 'different'),
    ({ marker }) => (marker.provider_name = 'third-party'),
  ]) {
    const item = scenario('apply')
    change(item)
    assert.throws(item.execute)
    assert.ok(!item.calls.some(([cmd]) => cmd === 'apply'))
  }
  const missing = scenario('plan', 'empty')
  missing.env.FIRST_USE = 'false'
  assert.throws(missing.execute)
  const wrongKey = scenario('apply', 'empty')
  wrongKey.env.AWS_SSE_CUSTOMER_KEY = Buffer.alloc(32, 2).toString('base64')
  assert.throws(wrongKey.execute)
  assert.ok(!wrongKey.calls.some(([cmd]) => cmd === 'apply'))
  const drift = scenario('plan')
  drift.versions[1] = 'unexpected'
  assert.throws(drift.execute)
  const stale = scenario('recheck')
  stale.env.APPLIED = hash('unexpected')
  assert.throws(stale.execute)
})

test('failed locks and rechecks cannot succeed or expose private diagnostics', () => {
  for (const [mode, command] of [
    ['apply', 'apply'],
    ['recheck', 'plan'],
  ]) {
    const { tools, execute } = scenario(mode)
    const fake = tools.terraform
    tools.terraform = (args) =>
      args[0] === command ? { status: 2, stdout: text, stderr: text } : fake(args)
    assert.throws(execute, (error) => !error.message.includes(text.toString()))
  }
  const unchanged = scenario('apply')
  unchanged.versions[2] = 'v1'
  assert.throws(unchanged.execute)
  const unlocked = scenario('apply')
  unlocked.tools.snapshot = () => ({
    state: unlocked.versions.shift(),
    locks: ['old'],
    released: 'old-release',
  })
  assert.throws(unlocked.execute)
})
