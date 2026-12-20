import { readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { isDeepStrictEqual } from 'node:util'
import { plan, publish, target } from './publish'

async function password() {
  if (!process.stdin.isTTY || !process.stdout.isTTY)
    throw new Error('Run in an interactive terminal.')
  const silent = new Writable({
    write(chunk, encoding, done) {
      done()
    },
  })
  const prompt = createInterface({ input: process.stdin, output: silent, terminal: true })
  try {
    process.stdout.write('Test account app password (hidden, Enter to publish): ')
    const value = (await prompt.question('')).trim()
    if (!value) throw new Error('Cancelled.')
    return value
  } finally {
    prompt.close()
    console.log()
  }
}

function readSeedKeys(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

async function main() {
  const args = process.argv.slice(2)
  const live = args.length === 1 && args[0] === '--publish'
  if (args.length && !live) throw new Error('Usage: npm run seed [-- --publish]')
  const path = '.music-seed-keys.json'
  const previous = readSeedKeys(path)
  const { keys, writes } = plan(previous)
  if (previous !== undefined && !isDeepStrictEqual(previous, keys)) {
    if (live)
      throw new Error('Seed keys do not match the examples. Keep the existing keys for review.')
    console.warn(
      'Saved keys differ from the current examples. Unmatched keys are provisional. The original file is unchanged.',
    )
  }
  console.log(live ? 'PUBLIC WRITE' : 'OFFLINE PREVIEW', target)
  for (const { collection, rkey, value } of writes) {
    console.log(
      'at://' + target.did + '/' + collection + '/' + rkey,
      JSON.stringify(value, null, 2),
    )
  }
  if (!live) {
    console.log('Nothing published. New keys are provisional until the first publish attempt.')
    return
  }
  if (!previous) writeFileSync(path, JSON.stringify(keys, null, 2), { flag: 'wx' })
  const results = await publish(writes, password)
  console.log('Verified public saves:')
  for (const { uri, cid } of results) console.log(uri, cid)
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
