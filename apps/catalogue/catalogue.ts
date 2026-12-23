import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import process from 'node:process'
import { DatabaseSync } from 'node:sqlite'
import { catalogueServer } from './api'
import { configuration } from './config'
import { createIndexer, getRecord, listRecords } from './index'
import { checkIndex } from './queries'
import { consumeTap, feedStatus, type Mode } from './tap'

async function serve(
  db: DatabaseSync,
  mode: Mode | 'serve',
  config: ReturnType<typeof configuration>,
) {
  const index = mode === 'serve' ? null : createIndexer(db, mode)
  checkIndex(db)
  const feed = feedStatus(mode)
  const server = catalogueServer(db, config.playerOrigin, feed)
  const shutdown = new AbortController()
  function stop() {
    shutdown.abort()
    server.close()
    setTimeout(() => server.closeAllConnections(), 3000).unref()
  }
  server.listen(config.port, config.host)
  await once(server, 'listening')
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
  console.error(`Catalogue at http://${config.host}:${config.port}`)
  const closed = once(server, 'close')
  if (mode !== 'serve' && index) await consumeTap(mode, index, config.tapUrl, shutdown.signal, feed)
  // A blocked feed needs operator attention. Keep the last committed
  // snapshot and probes available without a process restart loop.
  await closed
}

async function run(config: ReturnType<typeof configuration>) {
  const { command, file, uri } = config
  const live = command === 'start' || command === 'discover'
  if (live) mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file, { readOnly: !live, timeout: 5000 })
  try {
    if (live || command === 'serve') await serve(db, command, config)
    else
      console.log(
        JSON.stringify(command === 'list' ? listRecords(db) : getRecord(db, uri), null, 2),
      )
  } finally {
    db.close()
  }
}

let config
try {
  config = configuration(process.argv.slice(2), process.env)
} catch (error) {
  console.error((error as Error).message)
  process.exitCode = 1
}
if (config) {
  try {
    await run(config)
  } catch {
    console.error('Catalogue failed. Check index storage and listener settings.')
    process.exitCode = 1
  }
}
