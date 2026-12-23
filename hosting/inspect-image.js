import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const tag = process.argv[2]
const app = process.argv[3] ?? 'catalogue'
const { RUNNER_TEMP, GITHUB_SHA } = process.env
const dir = mkdtempSync(join(RUNNER_TEMP, 'layers-'))
const json = (file) => JSON.parse(readFileSync(join(dir, file), 'utf8'))
const [image] = JSON.parse(execFileSync('docker', ['image', 'inspect', tag]))

// Inspect every platform layer, including files that a later layer could hide.
execFileSync('docker', ['save', '-o', join(dir, 'image.tar'), tag])
execFileSync('tar', ['-xf', 'image.tar'], { cwd: dir })
const manifests = json('manifest.json')
assert.equal(manifests.length, 1)
const [{ Config, Layers }] = manifests
const { config, architecture, os, history } = json(Config)
assert.equal(os + '/' + architecture, 'linux/amd64')
assert.equal(config.User, '10001:10001')
assert.deepEqual(
  config.Entrypoint,
  app === 'catalogue'
    ? ['/node', '/app/catalogue.js']
    : ['/caddy', 'run', '--config', '/Caddyfile'],
)
assert.equal(config.Labels['org.opencontainers.image.revision'], GITHUB_SHA)
assert.ok(config.Env.every((entry) => entry.startsWith('PATH=')))
assert.ok(
  history.every(({ created_by }) =>
    /^(COPY |USER |ENTRYPOINT |LABEL org[.]opencontainers[.]image[.])/.test(created_by),
  ),
)

const files = Layers.flatMap((layer) =>
  execFileSync('tar', ['-tf', layer], { cwd: dir, encoding: 'utf8' }).trim().split(/\r?\n/),
)
function browserFiles() {
  const site = join('apps', app, 'dist')
  const assets = readdirSync(join(site, 'assets'))
  for (const name of assets) assert.match(name, /^[\w-]+\.(css|js)$/)
  return [
    'caddy',
    'Caddyfile',
    'site/',
    'site/index.html',
    'site/client-metadata.json',
    'site/assets/',
    ...assets.map((name) => 'site/assets/' + name),
  ]
}

const catalogueFiles = [
  'app/',
  'app/catalogue.js',
  'data/',
  'lib/',
  'lib/ld-musl-x86_64.so.1',
  'node',
  'usr/',
  'usr/lib/',
  'usr/lib/libatomic.so.1',
  'usr/lib/libatomic.so.1.2.0',
  'usr/lib/libgcc_s.so.1',
  'usr/lib/libstdc++.so.6',
  'usr/lib/libstdc++.so.6.0.34',
]
assert.deepEqual(files.sort(), (app === 'catalogue' ? catalogueFiles : browserFiles()).sort())
writeFileSync(join(RUNNER_TEMP, 'image-id'), image.Id)
console.log('Checked all', app, 'layers for', image.Id)
