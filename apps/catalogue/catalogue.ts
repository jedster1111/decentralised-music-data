import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { argv } from 'node:process'
import { DatabaseSync } from 'node:sqlite'
import { catalogueServer } from './api'
import { createIndexer, getRecord, listRecords } from './index'
import { trackPublisher } from './tap'

const [, , command, file, uri] = argv
if (
  !file ||
  !['start', 'serve', 'list', 'get'].includes(command) ||
  (command === 'get') !== Boolean(uri)
)
  throw new Error(
    'Usage: npm run catalogue -- start|serve|list|get <database> [record URI for get]',
  )

async function serve(db: DatabaseSync, live: boolean) {
  const index = live ? createIndexer(db) : null
  const server = catalogueServer(db)
  server.listen(8787, '127.0.0.1')
  await once(server, 'listening')
  console.error('Catalogue at http://127.0.0.1:8787')
  try {
    if (index) await trackPublisher(index)
    else await once(server, 'close')
  } finally {
    server.close()
  }
}

if (command === 'start') mkdirSync(dirname(file), { recursive: true })
const db = new DatabaseSync(file, { readOnly: command !== 'start', timeout: 5000 })
try {
  if (command === 'start' || command === 'serve') await serve(db, command === 'start')
  else
    console.log(JSON.stringify(command === 'list' ? listRecords(db) : getRecord(db, uri), null, 2))
} finally {
  db.close()
}
