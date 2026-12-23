import { setTimeout as delay } from 'node:timers/promises'
import {
  lexParse,
  MAX_CBOR_CONTAINER_LEN,
  MAX_CBOR_NESTED_LEVELS,
  MAX_CBOR_OBJECT_KEY_LEN,
} from '@atproto/lex'
import { parseTapEvent, type TapEvent, type TapHandler } from '@atproto/tap'
import {
  BufferOverflowError,
  CloseError,
  DataModeError,
  defaultShouldReconnect,
  MessageTooBigError,
  SocketError,
  websocket,
  type Sender,
} from '@atproto/ws-client'
import { publisher } from '../../shared/catalogue'

export type Mode = 'start' | 'discover'

export type Feed = {
  state: 'snapshot' | 'connecting' | 'connected' | 'retrying' | 'blocked'
  acknowledged: number
  lastAckAt: string | null
  reason: 'input' | 'write' | 'channel' | null
}

export function feedStatus(mode: Mode | 'serve'): Feed {
  return {
    state: mode === 'serve' ? 'snapshot' : 'connecting',
    acknowledged: 0,
    lastAckAt: null,
    reason: null,
  }
}

// Leave room for escaped JSON, the Tap envelope and a complete maximum
// message in the receive buffer after the 1 MiB pause threshold (UTF-16).
export const transportLimits = {
  maxPayload: 8 * 1024 * 1024,
  highWaterMark: 1024 * 1024,
  maxBufferedBytes: 17 * 1024 * 1024,
}

export function decode(message: string) {
  if (Buffer.byteLength(message) > transportLimits.maxPayload) throw new Error('Message too large')
  return parseTapEvent(
    lexParse(message, {
      strict: true,
      maxNestedLevels: MAX_CBOR_NESTED_LEVELS + 2,
      maxContainerLength: MAX_CBOR_CONTAINER_LEN,
      maxObjectKeyLen: MAX_CBOR_OBJECT_KEY_LEN,
    }),
  )
}

function badMessage(error: unknown) {
  if (error instanceof SocketError)
    return String((error.cause as NodeJS.ErrnoException)?.code).startsWith('WS_ERR_')
  return (
    error instanceof MessageTooBigError ||
    error instanceof BufferOverflowError ||
    error instanceof DataModeError
  )
}

function block(feed: Feed, reason: Feed['reason']) {
  feed.reason = reason
  feed.state = 'blocked'
  console.error('Tap stopped, check unacknowledged input before restarting:', reason)
}

async function register(tapUrl: string, signal: AbortSignal) {
  const response = await fetch(tapUrl + '/repos/add', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dids: [publisher.did] }),
    redirect: 'error',
    signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
  })
  await response.body?.cancel()
  if (!response.ok) throw new Error('Tap registration unavailable')
}

async function deliver(
  message: string,
  onEvent: TapHandler['onEvent'],
  sender: Sender<'text'>,
  signal: AbortSignal,
  feed: Feed,
) {
  let event: TapEvent
  try {
    event = decode(message)
  } catch {
    block(feed, 'input')
    return
  }
  // The indexer calls ack only after commit. On a lost send leave
  // redelivery to Tap, never accumulate an offline queue of acknowledgements.
  async function ack() {
    try {
      await sender.send(JSON.stringify({ type: 'ack', id: event.id }))
      feed.lastAckAt = new Date().toISOString()
      feed.acknowledged++
    } catch {
      sender.close(1011)
    }
  }
  try {
    await onEvent(event, { signal, ack })
  } catch {
    block(feed, 'write')
  }
}

async function trackPublisher(tapUrl: string, signal: AbortSignal, feed: Feed) {
  while (!signal.aborted) {
    try {
      await register(tapUrl, signal)
      return
    } catch {
      feed.state = 'retrying'
      await delay(3000, undefined, { signal })
    }
  }
}

export async function consumeTap(
  mode: Mode,
  onEvent: TapHandler['onEvent'],
  tapUrl = 'http://127.0.0.1:2480',
  signal = new AbortController().signal,
  feed = feedStatus(mode),
) {
  try {
    if (mode === 'start') await trackPublisher(tapUrl, signal, feed)
    const url = new URL('/channel', tapUrl)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    let sender: Sender<'text'>
    const channel = websocket(url, {
      ...transportLimits,
      dataMode: 'text',
      signal,
      handshakeTimeoutMs: 5000,
      shouldReconnect: (error) =>
        !badMessage(error) &&
        (defaultShouldReconnect(error) || (error instanceof CloseError && error.code === 1000)),
      onConnect(connection) {
        sender = connection
        feed.state = 'connected'
      },
      onReconnect() {
        feed.state = 'retrying'
        console.error('Reconnecting to Tap')
      },
    })
    for await (const message of channel) {
      await deliver(message, onEvent, sender!, signal, feed)
      if (feed.state === 'blocked') break
    }
  } catch (error) {
    if (!signal.aborted) block(feed, badMessage(error) ? 'input' : 'channel')
  }
}
