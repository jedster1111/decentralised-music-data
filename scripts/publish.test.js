import { afterEach, expect, test, vi } from 'vitest'
import { plan, publish, target } from './publish'
import { migrate, migratedKeys } from './migration'
import originals from './original-saves.json'

afterEach(() => vi.unstubAllGlobals())

function simulate({ did, pds, handle } = target) {
  const state = {
    records: [],
    batches: [],
    session: { did, handle, accessJwt: 'test-token' },
  }
  vi.stubGlobal('fetch', async (url, options) => {
    const { pathname, searchParams } = new URL(url)
    if (pathname.endsWith('resolveHandle')) return Response.json({ did })
    if (pathname === '/' + did)
      return Response.json({
        id: did,
        alsoKnownAs: ['at://' + handle],
        service: [{ id: '#atproto_pds', type: 'AtprotoPersonalDataServer', serviceEndpoint: pds }],
      })
    if (pathname.endsWith('getLatestCommit')) return Response.json({ cid: 'before' })
    if (pathname.endsWith('listRecords')) {
      return Response.json({
        records: state.records.filter((r) => r.value.$type === searchParams.get('collection')),
      })
    }
    expect(options.redirect).toBe('error')
    if (pathname.endsWith('createSession')) {
      expect(JSON.parse(options.body)).toEqual({ identifier: handle, password: 'fake' })
      return Response.json(state.session)
    }
    expect(pathname).toBe('/xrpc/com.atproto.repo.applyWrites')
    expect(options.headers.Authorization).toBe('Bearer test-token')
    const batch = JSON.parse(options.body)
    state.batches.push(batch)
    for (const { $type, collection, rkey, value } of batch.writes) {
      const uri = 'at://' + did + '/' + collection + '/' + rkey
      const exists = state.records.some((record) => record.uri === uri)
      expect(exists).toBe(!$type.endsWith('#create'))
      state.records = state.records.filter((record) => record.uri !== uri)
      if (!$type.endsWith('#delete')) state.records.push({ uri, cid: 'test-cid', value })
    }
    return Response.json({})
  })
  return state
}

test('one create-only transaction, verified by reading back, no second login on retry', async () => {
  const state = simulate()
  const { writes, keys } = plan()
  const password = vi.fn(() => 'fake')
  const results = await publish(writes, password)
  expect(results).toHaveLength(4)
  expect(writes.every((w) => w.$type === 'com.atproto.repo.applyWrites#create')).toBe(true)
  expect(await publish(plan(keys).writes, password)).toEqual(results)
  expect(state.batches).toEqual([{ repo: target.did, writes }])
  expect(password).toHaveBeenCalledTimes(1)
  state.records[0].value.name = 'Another artist'
  await expect(publish(writes, password)).rejects.toThrow('Unexpected saves')
  expect(state.batches).toHaveLength(1)
})

test('stops before asking for credentials if the PDS changed', async () => {
  simulate({ ...target, pds: 'https://another.test' })
  const password = vi.fn()
  await expect(publish(plan().writes, password)).rejects.toThrow('PDS changed')
  expect(password).not.toHaveBeenCalled()
})

test('a session for another DID cannot publish', async () => {
  const state = simulate()
  state.session.did = 'did:web:another.test'
  await expect(publish(plan().writes, () => 'fake')).rejects.toThrow('Session')
  expect(state.batches).toHaveLength(0)
})

const oldKeys = Object.fromEntries(originals.map(({ key, rkey }) => [key, rkey]))

function withOriginals() {
  const state = simulate()
  state.records = originals.map(({ value, rkey }) => ({
    uri: 'at://' + target.did + '/' + value.$type + '/' + rkey,
    cid: 'original',
    value: structuredClone(value),
  }))
  return state
}

test('migration previews one guarded batch, verifies four saves and recovers with either keys file', async () => {
  const state = withOriginals()
  const preview = await migrate(oldKeys)
  expect(state.batches).toHaveLength(0)
  expect(preview.map((w) => w.$type.split('#')[1]).sort()).toEqual([
    'create',
    'create',
    'create',
    'delete',
    'delete',
    'delete',
    'update',
  ])
  const password = vi.fn(() => 'fake')
  const result = await migrate(oldKeys, password)
  expect(result).toHaveLength(4)
  expect(result.map((r) => r.uri.split('/').pop()).sort()).toEqual(Object.values(oldKeys).sort())
  expect(result.find((r) => r.value.title === 'In Rainbows').value.savedAt).toBe(
    '2026-02-01T09:00:00Z',
  )
  expect(await migrate(oldKeys, password)).toEqual(result)
  expect(await migrate(migratedKeys, password)).toEqual(result)
  expect(state.batches).toEqual([{ repo: target.did, swapCommit: 'before', writes: preview }])
  expect(password).toHaveBeenCalledTimes(1)
})

test('migration refuses changed, partial and additional records or keys before login', async () => {
  const state = withOriginals()
  const password = vi.fn()
  await expect(migrate({}, password)).rejects.toThrow('seed keys')
  state.records[0].value.extra = true
  await expect(migrate(oldKeys, password)).rejects.toThrow('Unexpected public')
  const original = state.records.shift()
  await expect(migrate(oldKeys, password)).rejects.toThrow('Unexpected public')
  delete original.value.extra
  state.records.push(original, original)
  await expect(migrate(oldKeys, password)).rejects.toThrow('Unexpected public')
  expect(password).not.toHaveBeenCalled()
})
