import { Tap } from '@atproto/tap'
import { publisher } from '../../shared/catalogue'
import { describeEvent } from './events'

const tap = new Tap('http://127.0.0.1:2480')
console.error(new Date().toISOString(), 'Tracking', publisher.did)
await tap.addRepos([publisher.did])

const channel = tap.channel(
  {
    async onEvent(event, { ack }) {
      const receivedAt = new Date().toISOString()
      console.log(JSON.stringify({ receivedAt, ...describeEvent(event) }))
      await ack()
    },
    onError: console.error,
  },
  { onReconnectError: (error) => console.error('Reconnecting to Tap', error) },
)
await channel.start()
