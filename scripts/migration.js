import { isDeepStrictEqual as equal } from 'node:util'
import { getJson } from '../src/http'
import { listPages } from '../src/reader/repository'
import { applyBatch, plan, target, verifyTarget } from './publish'
import originals from './original-saves.json'

const action = 'com.atproto.repo.applyWrites#'
const rename = (key) => key.replace('.recording/', '.track/').replace('.releaseGroup/', '.release/')
const keysFor = (transform) =>
  Object.fromEntries(originals.map(({ key, rkey }) => [transform(key), rkey]))
const originalKeys = keysFor((key) => key)
export const migratedKeys = keysFor(rename)

function converted({ key, value }) {
  const { references, artistCredit, ...rest } = value
  const result = { ...rest, $type: rename(key).split('/')[0] }
  if (references) result.catalogueIds = references.map(({ catalogue, id }) => catalogue + ':' + id)
  if (artistCredit) {
    const credit = { name: artistCredit }
    if (artistCredit === 'Radiohead')
      credit.catalogueIds = ['musicbrainz.org:a74b1b7f-71a5-4011-9441-d0b5e4122711']
    if (artistCredit === 'Queen')
      credit.catalogueIds = ['musicbrainz.org:0383dadf-2a4e-4d10-a46a-e9e041da8eb3']
    result.artistCredits = [credit]
  }
  return result
}

function changes(original, creates) {
  const { rkey, value } = original
  const create = creates.find((w) => w.rkey === rkey)
  if (!equal(create?.value, converted(original)))
    throw new Error('Current example differs from migration for ' + rkey)
  if (create.collection === value.$type) return [{ ...create, $type: action + 'update' }]
  return [create, { $type: action + 'delete', collection: value.$type, rkey }]
}

function matches(records, expected) {
  return (
    records.length === expected.length &&
    expected.every(({ rkey, value }) =>
      records.some(
        (record) =>
          record?.uri === 'at://' + target.did + '/' + value.$type + '/' + rkey &&
          typeof record.cid === 'string' &&
          record.cid &&
          equal(record.value, value),
      ),
    )
  )
}

async function inspect(creates, signal) {
  const collections = new Set([...originals, ...creates].map(({ value }) => value.$type))
  const records = []
  for (const collection of collections) {
    for await (const page of listPages(target, collection, signal)) records.push(...page)
  }
  if (matches(records, creates)) return { complete: true, records }
  if (matches(records, originals)) return { complete: false, records }
  throw new Error('Unexpected public saves. Review all five collections before retrying.')
}

export async function migrate(keys, password) {
  if (!equal(keys, originalKeys) && !equal(keys, migratedKeys))
    throw new Error('Unexpected seed keys.')
  const { writes: creates } = plan(migratedKeys)
  const writes = originals.flatMap((original) => changes(original, creates))
  const signal = await verifyTarget()
  const url = new URL('/xrpc/com.atproto.sync.getLatestCommit', target.pds)
  url.searchParams.set('did', target.did)
  const { cid } = await getJson(url, 'Cannot read repository commit', signal)
  if (typeof cid !== 'string' || !cid.trim()) throw new Error('Missing repository commit.')
  const before = await inspect(creates, signal)
  if (before.complete) return before.records
  if (!password) return writes
  await applyBatch(writes, () => password(writes), cid)
  const after = await inspect(creates, signal)
  if (!after.complete) throw new Error('Migration could not be verified. Retry with the same keys.')
  return after.records
}
