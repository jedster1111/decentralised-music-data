import { execFileSync } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'

// Run inside Catalogue to avoid exposing Tap or opening another event channel.
const sample = `
  async function read(url) {
    const response = await fetch(url, { signal: AbortSignal.timeout(4000) })
    if (!response.ok) process.exit(1)
    return response.json()
  }
  const feed = await read('http://127.0.0.1:8787/feed')
  if (feed.state !== 'connected') process.exit(1)
  const {firehose} = await read(process.env.CATALOGUE_TAP_URL + '/stats/cursors')
  console.log(Number(firehose))
`

export function progress(cursor, last, now) {
  if (!Number.isSafeInteger(cursor) || cursor <= 0 || cursor < last?.cursor) {
    throw Error('Invalid or reversed firehose cursor')
  }
  if (cursor !== last?.cursor) return { cursor, since: now }
  if (now - last.since >= 60000) throw Error('Stalled firehose cursor')
  return last
}

if (import.meta.main) {
  let last
  try {
    for (;;) {
      const value = execFileSync(
        'kubectl',
        [
          '-n',
          'music-trial',
          'exec',
          'deployment/catalogue',
          '--',
          '/node',
          '--input-type=module',
          '-e',
          sample,
        ],
        { encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'pipe'] },
      )
      last = progress(Number(value), last, Date.now())
      console.log(new Date().toISOString(), last.cursor)
      await delay(15000)
    }
  } catch {
    console.error('ALERT: Check monitor access, Catalogue feed and relay progress immediately.')
    process.exitCode = 1
  }
}
