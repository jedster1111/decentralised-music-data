import { describeEvent } from './events'
import { trackPublisher } from './tap'

await trackPublisher(async (event, { ack }) => {
  const receivedAt = new Date().toISOString()
  console.log(JSON.stringify({ receivedAt, ...describeEvent(event) }))
  await ack()
})
