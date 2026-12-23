import assert from 'node:assert/strict'
import { test } from 'node:test'
import { affected, promotedRevision } from './select-release.js'

const apps = ['player', 'artist', 'catalogue']

test('application settings, app code and shared build inputs select their consumers', () => {
  const browsers = ['player', 'artist']
  for (const [file, expected] of [
    ['apps/player/App.tsx', ['player']],
    ['examples/library/track/3jzfcijpj2z2c.json', ['player']],
    ['hosting/kubernetes/player/kustomization.yaml', ['player']],
    ['hosting/kubernetes/artist/kustomization.yaml', ['artist']],
    ['hosting/kubernetes/workloads/catalogue.yaml', []],
    ['hosting/kubernetes/workloads/catalogue/restricted.yaml', ['catalogue']],
    ['hosting/kubernetes/workloads/catalogue/deployment.yaml', ['catalogue']],
    ['docker/catalogue.config.js', ['catalogue']],
    ['docker/browser.Dockerfile', browsers],
    ['docker/Caddyfile', browsers],
    ['hosting/kubernetes/browser/web.yaml', browsers],
    ['scripts/oauthMetadata.js', browsers],
    ['lexicons/uk/co/jedthompson/music/library/defs.json', apps],
    ['shared/identifiers.ts', apps],
    ['package-lock.json', apps],
    ['hosting/kubernetes/deployment.js', apps],
    ['docs/lexicons.md', []],
    ['hosting/kubernetes/edge/routes.yaml', []],
    ['hosting/kubernetes/workloads/tap.yaml', []],
    ['hosting/kubernetes/workloads/proxy.yaml', []],
  ]) {
    assert.deepEqual(
      apps.filter((app) => affected(app, [file])),
      expected,
      file,
    )
  }
})

test('a missing deployment tag bootstraps, inaccessible or invalid releases fail closed', async (t) => {
  const sha = 'a'.repeat(40)
  const fake = t.mock.method(globalThis, 'fetch')
  function revision(body, status = 200) {
    fake.mock.mockImplementation((url) =>
      url.includes('/token?')
        ? Response.json({ token: 'anonymous' })
        : Response.json(body, { status }),
    )
    return promotedRevision('owner/repo/player')
  }
  const absent = { errors: [{ code: 'MANIFEST_UNKNOWN' }] }
  assert.equal(await revision(absent, 404), null)
  await assert.rejects(revision(absent, 403), /Cannot read/)
  await assert.rejects(revision({}, 404), /Cannot read/)
  await assert.rejects(revision({}), /Invalid promoted revision/)
  const annotations = { 'org.opencontainers.image.revision': 'main@sha1:' + sha }
  assert.equal(await revision({ annotations }), sha)
})
