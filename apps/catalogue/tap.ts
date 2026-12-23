import { Tap, type TapHandler } from '@atproto/tap'
import { publisher } from '../../shared/catalogue'

export async function trackPublisher(onEvent: TapHandler['onEvent']) {
  const tap = new Tap('http://127.0.0.1:2480')
  console.error(new Date().toISOString(), 'Tracking', publisher.did)
  await tap.addRepos([publisher.did])
  const channel = tap.channel(
    { onEvent, onError: console.error },
    { onReconnectError: (error) => console.error('Reconnecting to Tap', error) },
  )
  await channel.start()
}
