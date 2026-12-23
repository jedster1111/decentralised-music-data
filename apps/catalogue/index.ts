import type { DatabaseSync } from 'node:sqlite'
import type { HandlerOpts, RecordEvent, TapEvent } from '@atproto/tap'
import { publisher } from '../../shared/catalogue'
import { profile } from '../../shared/generated/uk/co/jedthompson/music/catalogue'
import { catalogueChange, isPublisherDid } from './events'
import type { Mode } from './tap'

export function createIndexer(db: DatabaseSync, mode: Mode = 'start') {
  // Keep the last event ID after deletes and invalid replacements, so an old
  // delivery cannot resurrect a record. Assume increasing IDs on one Tap volume.
  // A configured index may predate identity tracking. Discovery always requires
  // a positive identity event, even when the profile arrives first.
  db.exec(`
    CREATE TABLE IF NOT EXISTS latest (
      uri TEXT PRIMARY KEY,
      event_id INTEGER NOT NULL,
      cid TEXT,
      value TEXT
    ) STRICT;
    CREATE VIEW IF NOT EXISTS records AS
      SELECT uri, cid, value FROM latest WHERE cid IS NOT NULL;
    CREATE INDEX IF NOT EXISTS profile_keys ON latest(uri)
      WHERE cid IS NOT NULL AND uri GLOB 'at://*/${profile.$type}/self';
    CREATE INDEX IF NOT EXISTS record_keys ON latest(uri) WHERE cid IS NOT NULL;
    CREATE TABLE IF NOT EXISTS accounts (
      profile_uri TEXT PRIMARY KEY,
      event_id INTEGER NOT NULL,
      active INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS deletions (
      did TEXT PRIMARY KEY,
      event_id INTEGER NOT NULL
    ) STRICT;
    BEGIN;
    DROP VIEW IF EXISTS profiles;
    DROP VIEW IF EXISTS visible_records;
    -- Take the at://<DID>/ prefix from each record, including guest recordings.
    -- The account event can exist without a corresponding profile record.
    CREATE VIEW visible_records AS
      SELECT uri, value FROM records
      LEFT JOIN accounts ON profile_uri =
        substr(uri, 1, 5 + instr(substr(uri, 6), '/')) || '${profile.$type}/self'
      WHERE active ${mode === 'discover' ? '= 1' : 'IS NOT 0'};
    CREATE VIEW profiles AS
      SELECT uri, value FROM visible_records WHERE uri GLOB 'at://*/${profile.$type}/self';
    COMMIT;
  `)
  const write = db.prepare(`
    INSERT INTO latest (uri, event_id, cid, value)
    SELECT ?, ?, ?, ? WHERE NOT EXISTS (
      SELECT 1 FROM deletions WHERE did = ? AND event_id >= ?
    )
    ON CONFLICT(uri) DO UPDATE SET
      event_id = excluded.event_id, cid = excluded.cid, value = excluded.value
    WHERE excluded.event_id > latest.event_id
  `)

  const updateAccount = db.prepare(`
    INSERT INTO accounts (profile_uri, event_id, active) VALUES (?, ?, ?)
    ON CONFLICT(profile_uri) DO UPDATE SET event_id = excluded.event_id, active = excluded.active
    WHERE excluded.event_id > accounts.event_id
  `)

  // A later activation must not bring back the deleted catalogue. Remember the
  // cutoff even for records that had not arrived when the deletion was handled.
  function deleteCatalogue(did: string, id: number) {
    const prefix = `at://${did}/`
    db.prepare(
      `
      INSERT INTO deletions VALUES (?, ?)
      ON CONFLICT(did) DO UPDATE SET event_id = max(event_id, excluded.event_id)
    `,
    ).run(did, id)
    db.prepare('DELETE FROM latest WHERE uri >= ? AND uri < ? AND event_id <= ?').run(
      prefix,
      prefix + '\x7f',
      id,
    )
  }

  function indexRecord(event: RecordEvent) {
    const change = catalogueChange(event)
    if (change) {
      const { uri, cid, value } = change
      const { changes } = write.run(uri, event.id, cid, value, event.did, event.id)
      if (changes) console.log(new Date().toISOString(), event.id, cid ? 'indexed' : 'removed')
    }
  }

  return async function index(event: TapEvent, { ack }: Pick<HandlerOpts, 'ack'>) {
    if (!isPublisherDid(event.did)) return ack()
    if (mode === 'start' && event.did !== publisher.did) return ack()
    if (event.type === 'identity') {
      const active = event.isActive && event.status === 'active'
      updateAccount.run(`at://${event.did}/${profile.$type}/self`, event.id, Number(active))
      if (event.status === 'deleted') deleteCatalogue(event.did, event.id)
    } else indexRecord(event)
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
