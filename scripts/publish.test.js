import { afterEach, expect, test, vi } from 'vitest'
import { plan, publish, target } from './publish'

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
    state.records = batch.writes.map(({ collection, rkey, value }) => ({
      uri: 'at://' + did + '/' + collection + '/' + rkey,
      cid: 'test-cid',
      value,
    }))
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
