import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { argv } from 'node:process'
import { DatabaseSync } from 'node:sqlite'
import { catalogueServer } from './api'
import { createIndexer, getRecord, listRecords } from './index'
import { consumeTap, type Mode } from './tap'

const [, , command, file, uri] = argv
if (
  !file ||
  !['start', 'discover', 'serve', 'list', 'get'].includes(command) ||
  (command === 'get') !== Boolean(uri)
)
  throw new Error(
    'Usage: npm run catalogue -- start|discover|serve|list|get <database> [record URI for get]',
  )

async function serve(db: DatabaseSync, mode: Mode | 'serve') {
  const server = catalogueServer(db)
  server.listen(8787, '127.0.0.1')
  await once(server, 'listening')
  console.error('Catalogue at http://127.0.0.1:8787')
  try {
    if (mode === 'serve') await once(server, 'close')
    else await consumeTap(mode, createIndexer(db, mode))
  } finally {
    server.close()
  }
}

const live = command === 'start' || command === 'discover'
if (live) mkdirSync(dirname(file), { recursive: true })
const db = new DatabaseSync(file, { readOnly: !live, timeout: 5000 })
try {
  if (live || command === 'serve') await serve(db, command)
  else
    console.log(JSON.stringify(command === 'list' ? listRecords(db) : getRecord(db, uri), null, 2))
} finally {
  db.close()
}
