import { once } from 'node:events'
import { DatabaseSync } from 'node:sqlite'
import { expect, it, onTestFinished, vi } from 'vitest'
import { WebSocketServer } from 'ws'
import { catalogueRequest } from './api'
import { recordUri } from './events'
import { edition, identity, song } from './fixtures'
import { createIndexer } from './index'
import { limits } from './queries'
import { consumeTap, feedStatus, transportLimits } from './tap'

async function fixture() {
  const db = new DatabaseSync(':memory:')
  const index = createIndexer(db, 'discover')
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0, path: '/channel' })
  const stop = new AbortController()
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  onTestFinished(() => {
    stop.abort()
    for (const client of server.clients) client.terminate()
    server.close()
    db.close()
    log.mockRestore()
    errors.mockRestore()
  })
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port
  async function connect() {
    const feed = feedStatus('discover')
    const connected = once(server, 'connection')
    const done = consumeTap('discover', index, url, stop.signal, feed)
    const [socket] = await connected
    return { socket, done, feed }
  }
  const read = () =>
    catalogueRequest(db, 'GET', '/release?uri=' + encodeURIComponent(recordUri(edition)))
  return { connect, stop, index, read, server }
}

function frame(id) {
  const cid = 'bafyrei' + 'a'.repeat(52)
  return JSON.stringify({ type: 'record', id, record: { ...song, cid } })
}

it('reconnects to Tap after an interruption and acknowledges a redelivery', async () => {
  const { connect, stop, server } = await fixture()
  const { socket, done, feed } = await connect()
  socket.send(frame(4))
  await once(socket, 'message')
  const reconnected = once(server, 'connection')
  socket.terminate()
  const [next] = await reconnected
  next.send(frame(4))
  const [ack] = await once(next, 'message')
  expect(JSON.parse(ack)).toEqual({ type: 'ack', id: 4 })
  expect(feed).toMatchObject({ state: 'connected', acknowledged: 2 })
  stop.abort()
  await done
})

it('closes on a transport overflow, then accepts a redelivery after correction and restart', async () => {
  const { connect, stop } = await fixture()
  const { socket, feed, done } = await connect()
  const ack = vi.fn()
  socket.on('message', ack)
  socket.send(frame(4).padEnd(transportLimits.maxPayload + 1))
  await done
  expect(feed).toMatchObject({ state: 'blocked', reason: 'input' })
  expect(ack).not.toHaveBeenCalled()
  const retry = await connect()
  for (const size of [transportLimits.maxPayload - 1, transportLimits.maxPayload]) {
    retry.socket.send(frame(4).padEnd(size))
    const [message] = await once(retry.socket, 'message')
    expect(JSON.parse(message)).toEqual({ type: 'ack', id: 4 })
  }
  stop.abort()
  await retry.done
})

it('acknowledges a new event queued alongside a full repeated release read', async () => {
  const { connect, stop, index, read } = await fixture()
  const tracks = Array(limits.positions).fill(recordUri(song))
  const sources = Array(40).fill({ url: 'https://example.com/music' })
  await index(identity, { ack: async () => {} })
  await index({ ...edition, record: { ...edition.record, tracks } }, { ack: async () => {} })
  await index({ ...song, record: { ...song.record, sources } }, { ack: async () => {} })
  const { socket, done } = await connect()
  const start = performance.now()
  socket.send(frame(5))
  const result = read()
  const bytes = Buffer.byteLength(JSON.stringify(result.body))
  const [message] = await once(socket, 'message')
  const elapsed = performance.now() - start
  expect(result.status).toBe(200)
  expect(result.body.tracks).toHaveLength(limits.positions)
  expect(JSON.parse(message)).toEqual({ type: 'ack', id: 5 })
  expect(read().body.tracks[0].recording.sources).toEqual([])
  console.info(
    'Loopback ack including synchronous release read',
    bytes,
    'bytes',
    elapsed.toFixed(1),
    'ms',
  )
  stop.abort()
  await done
})
