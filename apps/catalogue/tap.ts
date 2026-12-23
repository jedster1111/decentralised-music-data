import { Tap, type TapHandler } from '@atproto/tap'
import { publisher } from '../../shared/catalogue'

export type Mode = 'start' | 'discover'

export async function consumeTap(mode: Mode, onEvent: TapHandler['onEvent']) {
  const tap = new Tap('http://127.0.0.1:2480')
  if (mode === 'start') {
    console.error(new Date().toISOString(), 'Tracking', publisher.did)
    await tap.addRepos([publisher.did])
  } else {
    console.error(new Date().toISOString(), 'Listening for discovered publishers')
  }
  const channel = tap.channel(
    { onEvent, onError: console.error },
    { onReconnectError: (error) => console.error('Reconnecting to Tap', error) },
  )
  await channel.start()
}
