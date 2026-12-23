import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { deploy } from './deploy.js'
import { planFixture } from './fixtures/plan.js'

const hash = (value) => createHash('sha256').update(value).digest('hex')
const plan = Buffer.from('private saved binary')
const text = Buffer.from('private cluster preview')
const run = '1234567'
const sha = 'f'.repeat(40)

function scenario(mode) {
  const initial = mode === 'recheck' ? 'v2' : 'empty'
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
    DIGITALOCEAN_TOKEN: 'fixture',
    DO_TEAM_ID: 'a'.repeat(40),
    KUBERNETES_VERSION: '1.36.2-do.0',
    OPERATOR_IPV4: '1.1.1.1',
    FIRST_USE: 'true',
    APPLIED: hash(initial),
  }
  const json = planFixture()
  const inventories = []
  const versions = [initial, initial, 'v2']
  const calls = []
  const summaries = []
  let tips = 0
  const tools = {
    async inventory(stage) {
      inventories.push(stage)
    },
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
      const stdout = args.includes('-json') ? Buffer.from(JSON.stringify(json)) : text
      return { status: args[0] === 'plan' && mode === 'plan' ? 2 : 0, stdout }
    },
    read: () => plan,
    write: (bytes) => assert.deepEqual(bytes, plan),
    summary: (markdown) => summaries.push(markdown),
    store: {
      put: (_, bytes) => assert.deepEqual(bytes, plan),
      get: () => plan,
    },
  }
  return {
    env,
    tools,
    json,
    inventories,
    versions,
    calls,
    summaries,
    tips: () => tips,
    execute: () => deploy(mode, env, () => tools),
  }
}

async function freshApply(create = scenario('plan')) {
  const output = await create.execute()
  assert.match(output, /^binding=\d{13}\.[0-9a-f]{64}$/)
  const apply = scenario('apply')
  apply.env.PLAN_BINDING = output.slice('binding='.length)
  return apply
}

async function freshRecheck() {
  const apply = await freshApply()
  const applied = await apply.execute()
  assert.match(applied, /^applied=[0-9a-f]{64}$/)
  const recheck = scenario('recheck')
  recheck.env.APPLIED = applied.slice('applied='.length)
  return recheck
}

test('first use only applies the exact reviewed plan with a lock and a fresh empty follow-up', async () => {
  const create = scenario('plan')
  const apply = await freshApply(create)
  assert.deepEqual(create.inventories, ['plan'])
  assert.deepEqual(create.calls[0], [
    'init',
    '-input=false',
    '-backend-config=state.s3.tfbackend',
    '-lockfile=readonly',
  ])
  assert.ok(create.calls[1].includes('-lock=false'))
  assert.deepEqual(create.calls[2], ['show', '-json', 'cluster.tfplan'])
  await apply.execute()
  assert.equal(apply.tips(), 2)
  assert.deepEqual(apply.inventories, ['apply'])
  assert.deepEqual(
    apply.calls.map(([command]) => command),
    ['init', 'show', 'apply'],
  )
  assert.deepEqual(apply.calls.at(-1), [
    'apply',
    '-input=false',
    '-lock=true',
    '-lock-timeout=0s',
    'cluster.tfplan',
  ])
  const recheck = await freshRecheck()
  assert.equal(await recheck.execute(), undefined)
  assert.deepEqual(recheck.inventories, ['recheck'])
  assert.deepEqual(
    recheck.calls.map(([command]) => command),
    ['init', 'plan'],
  )
})

test('only an accepted, saved plan publishes the allowlisted GitHub summary', async (t) => {
  t.mock.method(Date, 'now', () => Date.UTC(2026, 11, 23, 14, 30))
  const create = scenario('plan')
  create.json.extra = 'private markdown [link](untrusted)'
  await create.execute()
  assert.equal(create.summaries.length, 1)
  const [summary] = create.summaries
  assert.match(summary, /2 to add, 0 to change, 0 to destroy/)
  assert.match(summary, /LON1/)
  assert.match(summary, /Kubernetes 1\.36 .*one worker \(1 vCPU, 2 GiB\)/)
  assert.match(summary, /one approved IP/)
  assert.match(summary, /2026-12-23 15:30:00 UTC/)
  for (const value of [
    create.json.extra,
    plan.toString(),
    text.toString(),
    ...Object.values(create.env),
  ]) {
    if (value.length >= 4) assert.ok(!summary.includes(value))
  }
  const rejected = scenario('plan')
  rejected.json.resource_changes[1].change.after.ha = true
  await assert.rejects(rejected.execute)
  assert.deepEqual(rejected.summaries, [])
  const unsaved = scenario('plan')
  unsaved.tools.store.put = () => {
    throw Error('private details')
  }
  await assert.rejects(unsaved.execute)
  assert.deepEqual(unsaved.summaries, [])
})

test('untrusted run metadata fails before accessing any backend', async () => {
  for (const change of [
    { GITHUB_ACTIONS: undefined },
    { FIRST_USE: 'false' },
    { DIGITALOCEAN_TOKEN: '' },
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
    await assert.rejects(execute)
    assert.equal(calls.length, 0)
  }
})

test('a plan that expires during inventory cannot apply', async (t) => {
  const apply = await freshApply()
  apply.tools.inventory = async () => {
    const created = Number(apply.env.PLAN_BINDING.split('.')[0])
    t.mock.method(Date, 'now', () => created + 3600000)
  }
  await assert.rejects(apply.execute)
  assert.ok(!apply.calls.some(([cmd]) => cmd === 'apply'))
})

test('block state resets, drift, mismatches and loss of main', async () => {
  for (const change of [
    ({ versions }) => (versions[0] = 'existing'),
    ({ tools }) =>
      (tools.inventory = async () => {
        throw Error('wrong team')
      }),
    ({ tools }) =>
      (tools.tip = () => {
        throw Error('changed tip')
      }),
    ({ versions }) => (versions[1] = 'new-version'),
    ({ env }) => (env.PLAN_BINDING = ''),
    ({ tools }) => (tools.store.get = () => Buffer.from('changed')),
    ({ json }) => (json.resource_changes[1].change.after.ha = true),
    ({ env }) => (env.AWS_SSE_CUSTOMER_KEY = Buffer.alloc(32, 2).toString('base64')),
    ({ env }) => (env.DO_TEAM_ID = 'b'.repeat(40)),
  ]) {
    const item = await freshApply()
    change(item)
    await assert.rejects(item.execute)
    assert.ok(!item.calls.some(([cmd]) => cmd === 'apply'))
  }
  const drift = scenario('plan')
  drift.versions[1] = 'unexpected'
  await assert.rejects(drift.execute)
  const stale = await freshRecheck()
  stale.versions[0] = 'unexpected'
  await assert.rejects(stale.execute)
  const changed = await freshRecheck()
  changed.env.OPERATOR_IPV4 = '8.8.8.8'
  await assert.rejects(changed.execute)
})

test('failed locks and rechecks cannot succeed or expose private diagnostics', async () => {
  for (const [mode, command] of [
    ['apply', 'apply'],
    ['recheck', 'plan'],
  ]) {
    const { tools, execute } = mode === 'recheck' ? await freshRecheck() : await freshApply()
    const fake = tools.terraform
    tools.terraform = (args) =>
      args[0] === command ? { status: 2, stdout: text, stderr: text } : fake(args)
    await assert.rejects(execute, (error) => !error.message.includes(text.toString()))
  }
  const unchanged = await freshApply()
  unchanged.versions[2] = 'empty'
  await assert.rejects(unchanged.execute)
  const unlocked = await freshApply()
  unlocked.tools.snapshot = () => ({
    state: unlocked.versions.shift(),
    locks: [],
  })
  await assert.rejects(unlocked.execute)
})
