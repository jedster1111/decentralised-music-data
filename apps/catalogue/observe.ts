import { describeEvent } from './events'
import { consumeTap } from './tap'

await consumeTap('start', async (event, { ack }) => {
  const receivedAt = new Date().toISOString()
  console.log(JSON.stringify({ receivedAt, ...describeEvent(event) }))
  await ack()
})
