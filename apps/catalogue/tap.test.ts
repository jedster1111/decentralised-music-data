import { DatabaseSync } from 'node:sqlite'
import { MessageTooBigError, websocket, type WebSocketOptions } from '@atproto/ws-client'
import { afterEach, expect, it, onTestFinished, vi } from 'vitest'
import { catalogueRequest } from './api'
import { recordUri } from './events'
import { edit, edition, identity, song } from './fixtures'
import { createIndexer, getRecord } from './index'
import { consumeTap, decode, feedStatus, transportLimits } from './tap'

vi.mock(import('@atproto/ws-client'), async (original) => ({
  ...(await original()),
  websocket: vi.fn(),
}))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function message(value: unknown = song.record, id = song.id) {
  const { type, ...record } = song
  const cid = 'bafyrei' + 'a'.repeat(52)
  return JSON.stringify({ type, id, record: { ...record, record: value, cid } })
}

function fixture() {
  const db = new DatabaseSync(':memory:')
  onTestFinished(() => db.close())
  const index = createIndexer(db, 'discover')
  const feed = feedStatus('discover')
  const send = vi.fn(async (_message: string) => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const read = () =>
    catalogueRequest(db, 'GET', '/release?uri=' + encodeURIComponent(recordUri(edition)))
  const run = (frames: string[], mode: 'start' | 'discover' = 'discover') => {
    Object.assign(feed, feedStatus(mode))
    vi.mocked(websocket).mockImplementation(async function* (_url, options) {
      const opts = options as WebSocketOptions<'text'>
      expect(opts).toMatchObject(transportLimits)
      opts.onConnect?.({ send, close: vi.fn(), protocol: '' })
      yield* frames
    })
    return consumeTap(mode, index, 'http://tap:2480', new AbortController().signal, feed)
  }
  return { db, index, feed, send, run, log, warn, read }
}

it('registers the one configured DID only for start and accepts a quiet feed', async () => {
  const { run, feed } = fixture()
  const register = vi.fn().mockResolvedValue(new Response())
  vi.stubGlobal('fetch', register)
  await run([])
  expect(register).not.toHaveBeenCalled()
  expect(feed).toMatchObject({ state: 'connected', lastAckAt: null, acknowledged: 0 })
  await run([], 'start')
  expect(register).toHaveBeenCalledWith(
    'http://tap:2480/repos/add',
    expect.objectContaining({ body: JSON.stringify({ dids: [song.did] }) }),
  )
  expect(websocket).toHaveBeenCalledTimes(2)
})

it('bounds UTF-8 messages, depth, container counts and key lengths at the envelope', () => {
  const serial = message({ ...song.record, extra: '海' })
  function nested(depth: number) {
    let extra: unknown = true
    for (let i = 0; i < depth; i++) extra = [extra]
    return message({ ...song.record, extra })
  }
  for (const offset of [-1, 0, 1]) {
    const inputs = [
      serial.padEnd(
        serial.length + transportLimits.maxPayload - Buffer.byteLength(serial) + offset,
      ),
      nested(256 + offset),
      message({ ...song.record, extra: Array(131072 + offset).fill(1) }),
      message({ ...song.record, ['x'.repeat(8192 + offset)]: 1 }),
    ]
    for (const input of inputs) {
      if (offset > 0) expect(() => decode(input)).toThrow()
      else expect(decode(input).id).toBe(song.id)
    }
  }
})

it('blocks the consumer on undecodable input without logging, acknowledging or retrying it', async () => {
  const { run, feed, send, log, db } = fixture()
  await run(['secret payload', message()])
  expect(feed).toMatchObject({ state: 'blocked', reason: 'input' })
  expect(send).not.toHaveBeenCalled()
  expect(log.mock.calls.flat().join(' ')).not.toContain('secret')
  const options = vi.mocked(websocket).mock.calls.at(-1)?.[1] as WebSocketOptions<'text'>
  if (typeof options.shouldReconnect !== 'function') throw new Error('Expected retry policy')
  expect(options.shouldReconnect(new MessageTooBigError(transportLimits.maxPayload), 0)).toBe(false)
  await run([message()])
  expect(getRecord(db, recordUri(song))?.value).toEqual(song.record)
  expect(send).toHaveBeenCalledOnce()
})

it('processes one delivery at a time and commits before ack, including invalid replacements', async () => {
  const { run, feed, send, warn, db } = fixture()
  const title = () => getRecord(db, recordUri(song))?.value.title
  const seen: unknown[] = []
  send.mockImplementation(async () => {
    await Promise.resolve()
    seen.push(title())
  })
  await run([
    message(),
    message({ ...song.record, title: 'secret', sources: 'bad' }, 5),
    message(),
    message(edit.record, 6),
  ])
  expect(seen).toEqual([song.record.title, undefined, undefined, edit.record.title])
  expect(warn.mock.calls).toEqual([['Invalid replacement', 5]])
  expect(feed.acknowledged).toBe(4)
  expect(feed.lastAckAt).toBeTruthy()
})

it('leaves a failed write unacknowledged and accepts redelivery after storage recovery', async () => {
  const { db, index, run, send, feed, read } = fixture()
  await index(identity, { ack: async () => {} })
  await index(edition, { ack: async () => {} })
  db.exec('PRAGMA query_only = ON')
  await run([message()])
  expect(send).not.toHaveBeenCalled()
  expect(feed).toMatchObject({ state: 'blocked', reason: 'write' })
  expect(read().body).toMatchObject({ tracks: [{ recording: null }] })
  db.exec('PRAGMA query_only = OFF')
  await run([message()])
  expect(send).toHaveBeenCalledWith(JSON.stringify({ type: 'ack', id: song.id }))
  expect(read().body).toMatchObject({ tracks: [{ recording: { title: song.record.title } }] })
})
