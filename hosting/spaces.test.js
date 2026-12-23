import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { test } from 'node:test'
import { planStore, readSnapshot, stateVersion } from './spaces.js'

const bucket = 'test-bucket'
const state = { Key: 'cluster.tfstate', VersionId: 'old', IsLatest: true }
const lock = { Key: 'cluster.tfstate.tflock', VersionId: 'held', IsLatest: true }
const page = { Name: bucket, IsTruncated: false }
const enabled = { Status: 'Enabled' }
const storageEnv = { PLAN_BUCKET: bucket, TEMP: tmpdir(), TMPDIR: tmpdir() }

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

test('upload a single private plan conditionally and fetch its bytes only on request', (t) => {
  t.mock.property(process, 'env', storageEnv)
  assert.throws(() => planStore(() => ({})))
  const key = 'review/123/1/plan.tfplan'
  const bytes = Buffer.from([0, 255, 1])
  const calls = []
  const store = planStore((target, command, ...args) => {
    assert.equal(target, bucket)
    calls.push(command)
    if (command === 'get-bucket-versioning') return enabled
    if (command === 'put-object') {
      assert.deepEqual(args.slice(0, -1), [
        '--key',
        key,
        '--if-none-match',
        '*',
        '--acl',
        'private',
        '--body',
      ])
      assert.deepEqual(readFileSync(args.at(-1)), bytes)
    } else {
      assert.deepEqual(args.slice(0, -1), ['--key', key])
      writeFileSync(args.at(-1), bytes)
    }
    return { VersionId: 'v1' }
  })
  assert.equal(store.put(key, bytes), 'v1')
  assert.deepEqual(calls, ['get-bucket-versioning', 'put-object'])
  assert.deepEqual(store.get(key), bytes)
  assert.deepEqual(calls, ['get-bucket-versioning', 'put-object', 'get-object'])
})

test('reject missing plan versions or an absent download', (t) => {
  t.mock.property(process, 'env', storageEnv)
  for (const VersionId of [undefined, 'null', '']) {
    const store = planStore((_, command, ...args) => {
      if (command === 'get-bucket-versioning') return enabled
      if (command === 'get-object') writeFileSync(args.at(-1), 'test')
      return { VersionId }
    })
    assert.throws(() => store.put('key', Buffer.from('test')))
    assert.throws(() => store.get('key'))
  }
  const missing = planStore(() => ({ ...enabled, VersionId: 'v1' }))
  assert.throws(() => missing.get('key'))
})
