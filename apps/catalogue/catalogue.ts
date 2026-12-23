import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { argv } from 'node:process'
import { DatabaseSync } from 'node:sqlite'
import { createIndexer, getRecord, listRecords } from './index'
import { trackPublisher } from './tap'

const [, , command, file, uri] = argv
if (!file || !['start', 'list', 'get'].includes(command) || (command === 'get') !== Boolean(uri))
  throw new Error('Usage: npm run catalogue -- start|list|get <database> [record URI for get]')

if (command === 'start') mkdirSync(dirname(file), { recursive: true })
const db = new DatabaseSync(file, { readOnly: command !== 'start', timeout: 5000 })
try {
  if (command === 'start') await trackPublisher(createIndexer(db))
  else
    console.log(JSON.stringify(command === 'list' ? listRecords(db) : getRecord(db, uri), null, 2))
} finally {
  db.close()
}
