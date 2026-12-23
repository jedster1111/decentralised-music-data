import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { test } from 'node:test'
import { planStore, readSnapshot, stateVersion } from './spaces.js'

const bucket = 'test-bucket'
const state = { Key: 'cluster.tfstate', VersionId: 'old', IsLatest: true }
const lock = { Key: 'cluster.tfstate.tflock', VersionId: 'held', IsLatest: true }
const page = { Name: bucket, IsTruncated: false }
const enabled = { Status: 'Enabled' }

test('distinguish empty state, a released lock and a deleted state', () => {
  assert.equal(stateVersion(page, bucket), 'empty')
  const history = {
    Versions: [state, { ...lock, IsLatest: false }],
    DeleteMarkers: [{ ...lock, VersionId: 'released' }],
  }
  assert.equal(stateVersion({ ...page, ...history }, bucket), 'old')
  assert.deepEqual(
    readSnapshot(bucket, (_, command) =>
      command === 'get-bucket-versioning' ? enabled : { ...page, ...history },
    ),
    { state: 'old', locks: ['held'], released: 'released' },
  )
  for (const changes of [
    { IsTruncated: true },
    { IsTruncated: undefined },
    { Name: 'wrong' },
    { Versions: [lock] },
    { Versions: [state, lock] },
    { Versions: [state, state] },
    { Versions: [{ ...state, IsLatest: false }] },
    { DeleteMarkers: [state] },
    { DeleteMarkers: [lock] },
    { Versions: [{ ...state, Key: 'unrelated' }] },
    ...[null, undefined, 'null', '', 'empty'].map((VersionId) => ({
      Versions: [{ ...state, VersionId }],
    })),
  ])
    assert.throws(() => stateVersion({ ...page, ...changes }, bucket))
})

test('fail on suspended or absent versioning, including an empty first bucket', () => {
  for (const settings of [{}, { Status: 'Suspended' }]) {
    assert.throws(() => readSnapshot(bucket, () => settings))
  }
  assert.equal(
    readSnapshot(bucket, (_, command) => (command === 'get-bucket-versioning' ? enabled : page))
      .state,
    'empty',
  )
})

test('require versioned plan storage and fetch the requested bytes by exact version', () => {
  process.env.PLAN_BUCKET = bucket
  assert.throws(() => planStore(() => ({})))
  const bytes = Buffer.from('ciphertext')
  let version = 'v1'
  const store = planStore((target, command, ...args) => {
    assert.equal(target, bucket)
    if (command === 'get-bucket-versioning') return enabled
    if (command === 'get-object') {
      assert.deepEqual(args.slice(0, -1), ['--key', 'key', '--version-id', 'v1'])
      writeFileSync(args.at(-1), bytes)
    }
    return { VersionId: version }
  })
  assert.equal(store.put('key', bytes), 'v1')
  assert.deepEqual(store.get('key', 'v1'), bytes)
  version = 'v2'
  assert.throws(() => store.get('key', 'v1'))
  version = 'null'
  assert.throws(() => store.put('key', bytes))
})

test('a second conditional receipt upload must conflict and leave the first version current', () => {
  process.env.PLAN_BUCKET = bucket
  for (const result of ['PreconditionFailed', 'AccessDenied', 'overwritten', 'changed']) {
    let writes = 0
    const store = planStore((target, command, ...args) => {
      assert.equal(target, bucket)
      if (command === 'get-bucket-versioning') return enabled
      if (command === 'head-object') return { VersionId: result === 'changed' ? 'v2' : 'v1' }
      assert.equal(command, 'put-object')
      assert.deepEqual(args.slice(2, 6), ['--if-none-match', '*', '--acl', 'private'])
      if (++writes === 1 || result === 'overwritten') return { VersionId: 'v1' }
      const code = result === 'changed' ? 'PreconditionFailed' : result
      throw Object.assign(new Error(), { stderr: Buffer.from('An error occurred (' + code + ')') })
    })
    const publish = () => store.put('private/receipt.json', Buffer.from('fixture'))
    if (result === 'PreconditionFailed') assert.equal(publish(), 'v1')
    else assert.throws(publish)
    assert.equal(writes, 2)
  }
})
