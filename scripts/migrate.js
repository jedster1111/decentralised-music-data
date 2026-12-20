import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { migrate, migratedKeys } from './migration'
import { password } from './password'
import { target } from './publish'

const path = '.music-seed-keys.json'
const readKeys = () => JSON.parse(readFileSync(path, 'utf8'))

async function confirmBatch(writes) {
  console.log('PUBLIC MIGRATION', JSON.stringify(writes, null, 2))
  return password()
}

async function main() {
  const args = process.argv.slice(2)
  const live = args.length === 1 && args[0] === '--publish'
  if (args.length && !live) throw new Error('Usage: npm run migrate [-- --publish]')
  const keys = readKeys()
  console.log(target)
  const result = await migrate(keys, live ? confirmBatch : undefined)
  if (!live) {
    console.log(
      result[0].uri ? 'Already migrated' : 'Proposed batch',
      JSON.stringify(result, null, 2),
    )
    console.log('Read only. No public records or seed keys changed.')
    return
  }
  console.log('Verified public saves:')
  for (const { uri, cid } of result) console.log(uri, cid)
  if (isDeepStrictEqual(keys, migratedKeys)) return
  if (!isDeepStrictEqual(keys, readKeys())) throw new Error('Seed keys changed during migration.')
  const temp = path + '.' + process.pid + '.tmp'
  writeFileSync(temp, JSON.stringify(migratedKeys, null, 2), { flag: 'wx' })
  renameSync(temp, path)
  console.log('Seed keys updated.')
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
