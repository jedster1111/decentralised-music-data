import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'

const image = process.argv[2] ?? 'music-008b-catalogue'
const name = 'catalogue-' + randomUUID()
const options = ['run', '--pull=never', '--read-only', '--network=none', '--cap-drop=ALL']

function docker(...args) {
  return execFileSync('docker', args, { encoding: 'utf8', stdio: 'pipe' }).trim()
}

function expectFailure(message, ...args) {
  assert.throws(
    () => docker(...options, '--rm', ...args, image, 'discover', '/data/test.sqlite'),
    (err) => err.status === 1 && err.stderr.includes(message) && !err.stderr.includes('secret'),
  )
}

// Run with the image's own Node binary, entirely inside the isolated container.
async function check() {
  const assert = (await import('node:assert')).strict
  const api = 'http://127.0.0.1:8787'
  assert.equal(process.getuid(), 10001)
  for (let i = 0; i < 20; i++) {
    if (await fetch(api + '/health').catch(() => null)) break
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  for (const path of ['/health', '/ready']) assert.equal((await fetch(api + path)).status, 200)
  const feed = await fetch(api + '/feed')
  assert.equal(feed.status, 503)
  assert.ok(['connecting', 'retrying'].includes((await feed.json()).state))
  assert.equal((await fetch(api + '/artists?q=' + 'x'.repeat(8200))).status, 414)
  const player = 'https://music.example'
  for (const Origin of [undefined, player, 'https://other.example', 'http://127.0.0.1:5174']) {
    const response = await fetch(api + '/artists?q=tide', { headers: Origin ? { Origin } : {} })
    assert.equal(
      response.headers.get('access-control-allow-origin'),
      Origin === player ? player : null,
    )
    assert.deepEqual(await response.json(), { artists: [] })
  }
}

expectFailure('storage')
expectFailure('Invalid CATALOGUE_TAP_URL', '-e', 'CATALOGUE_TAP_URL=http://user:secret@tap')
docker(
  ...options,
  '-d',
  '--name',
  name,
  '--tmpfs',
  '/data:uid=10001,gid=10001',
  '-e',
  'CATALOGUE_PLAYER_ORIGIN=https://music.example',
  image,
  'discover',
  '/data/test.sqlite',
)
try {
  docker('exec', name, '/node', '--input-type=module', '-e', 'await (' + check + ')()')
  docker('stop', '-t', '6', name)
  assert.equal(docker('inspect', '--format', '{{.State.ExitCode}}', name), '0')
  console.log('Isolated Catalogue image checks passed')
} finally {
  docker('rm', '-f', name)
}
