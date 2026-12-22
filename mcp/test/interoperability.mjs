import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { createServer } from '../dist/server.js'
import {
  aFirst,
  aLast,
  aOnly,
  ambiguous,
  artist,
  badMix,
  cases,
  did,
  handle,
  numericDomain,
  release,
  repository,
  track,
} from '../../interop/fixtures.ts'

async function readTool(scenario) {
  const repo = repository(scenario)
  const server = createServer(repo.request)
  const client = new Client({ name: 'offline', version: '1' })
  const [left, right] = InMemoryTransport.createLinkedPair()
  await server.connect(left)
  await client.connect(right)
  try {
    const result = await client.callTool({ name: 'get_library', arguments: { handle } })
    repo.verify()
    assert.ok(!result.isError, scenario.name)
    assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent, scenario.name)
    return result.structuredContent
  } finally {
    await client.close()
  }
}

function expectedIssues(skipped) {
  return [artist, release, track].flatMap((collection) => {
    const count = skipped.filter(({ value }) => value.$type === collection).length
    if (!count) return []
    const noun = count === 1 ? 'record' : 'records'
    return [{ collection, message: `Skipped ${count} malformed or repeated ${noun}` }]
  })
}

test(`get_library reports the same saves and issues in ${cases.length} cases plus a disputed domain`, async (t) => {
  const unexpected = t.mock.method(globalThis, 'fetch', () =>
    assert.fail('Unexpected network request'),
  )
  for (const scenario of [...cases, numericDomain.mcpAndPlayer]) {
    const library = await readTool(scenario)
    const { name, kept, skipped } = scenario
    assert.deepEqual(
      library,
      {
        handle,
        did,
        complete: !skipped.length,
        issues: expectedIssues(skipped),
        artists: [],
        releases: [],
        tracks: kept.map(({ uri, value }) => ({ uri, value })),
      },
      name,
    )
    if (process.argv.includes('--demo')) {
      if (scenario === aOnly)
        console.log('get_library · A alone\n' + JSON.stringify(library, null, 2))
      if ([aFirst, aLast, ambiguous, badMix, numericDomain.mcpAndPlayer].includes(scenario)) {
        console.log(name, '·', library.tracks.length, 'kept · complete', library.complete)
        for (const { value } of library.tracks) console.log(value.title, value.catalogueIds ?? [])
        for (const issue of library.issues) console.log(issue.message)
      }
    }
  }
  assert.equal(unexpected.mock.callCount(), 0)
})
