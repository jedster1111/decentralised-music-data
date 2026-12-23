import type { DatabaseSync } from 'node:sqlite'
import type { HandlerOpts, TapEvent } from '@atproto/tap'
import { catalogueChange } from './events'

export function createIndexer(db: DatabaseSync) {
  // Keep the last event ID after deletes and invalid replacements, so an old
  // delivery cannot resurrect a record. Assume increasing IDs on one Tap volume.
  db.exec(`
    CREATE TABLE IF NOT EXISTS latest (
      uri TEXT PRIMARY KEY,
      event_id INTEGER NOT NULL,
      cid TEXT,
      value TEXT
    ) STRICT;
    CREATE VIEW IF NOT EXISTS records AS
      SELECT uri, cid, value FROM latest WHERE cid IS NOT NULL;
  `)
  const write = db.prepare(`
    INSERT INTO latest (uri, event_id, cid, value) VALUES (?, ?, ?, ?)
    ON CONFLICT(uri) DO UPDATE SET
      event_id = excluded.event_id, cid = excluded.cid, value = excluded.value
    WHERE excluded.event_id > latest.event_id
  `)

  return async function index(event: TapEvent, { ack }: Pick<HandlerOpts, 'ack'>) {
    const change = catalogueChange(event)
    if (change) {
      const { uri, cid, value } = change
      const { changes } = write.run(uri, event.id, cid, value)
      if (changes) console.log(new Date().toISOString(), event.id, uri, cid ?? 'removed')
    }
    await ack()
  }
}

export function listRecords(db: DatabaseSync) {
  return db.prepare('SELECT uri, cid FROM records ORDER BY uri').all()
}

export function getRecord(db: DatabaseSync, uri: string) {
  const row = db.prepare('SELECT * FROM records WHERE uri = ?').get(uri)
  if (!row) return null
  return { uri, cid: row.cid, value: JSON.parse(String(row.value)) }
}
