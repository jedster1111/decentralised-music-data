import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { isIPv4 } from 'node:net'
import { join } from 'node:path'
import { parse, stringify } from 'yaml'
import { publicIPv4, specialRanges } from '../../scripts/tapProxy.js'
import release from './release.json' with { type: 'json' }

const repository = 'ghcr.io/jedster1111/decentralised-music-data/catalogue'

export function exclusions({ nodes, api, admin }) {
  for (const addresses of [nodes, api, admin]) {
    assert(Array.isArray(addresses) && addresses.every(isIPv4), 'List IPv4 addresses only')
    assert(addresses.some(publicIPv4), 'Include public worker, API and administrative addresses')
  }
  return [...new Set([...nodes, ...api, ...admin].filter(publicIPv4))].sort()
}

function configureNetwork(directory, excluded) {
  const path = join(directory, 'upstream.yaml')
  const policy = parse(readFileSync(path, 'utf8'))
  const except = [...specialRanges, ...excluded.map((ip) => ip + '/32')]
  policy.spec.egress.push({
    to: [{ ipBlock: { cidr: '0.0.0.0/0', except } }],
    ports: [{ protocol: 'TCP', port: 443 }],
  })
  writeFileSync(path, stringify(policy))
  writeFileSync(join(directory, 'excluded.json'), JSON.stringify(excluded))
  cpSync(new URL('../../scripts/tapProxy.js', import.meta.url), join(directory, 'tapProxy.js'))
}

function configurePair(directory, pair, image) {
  const path = join(directory, 'kustomization.yaml')
  const config = parse(readFileSync(path, 'utf8'))
  config.images = [{ name: 'catalogue', newName: repository, digest: image.digest }]
  config.labels = [{ pairs: { pair }, includeTemplates: true }]
  config.commonAnnotations = { 'music.jedthompson.co.uk/catalogue-source': image.source }
  for (const name of ['tap', 'catalogue']) {
    const claim = name + '-' + pair
    for (const [kind, field] of [
      ['PersistentVolumeClaim', '/metadata/name'],
      ['Deployment', '/spec/template/spec/volumes/0/persistentVolumeClaim/claimName'],
    ]) {
      config.patches.push({
        target: { kind, name },
        patch: JSON.stringify([{ op: 'replace', path: field, value: claim }]),
      })
    }
  }
  // Keep string labels such as "on" quoted for Kustomize's YAML 1.1 reader.
  writeFileSync(path, JSON.stringify(config))
}

export function render(inventory, image = release) {
  assert.match(image.source, /^[0-9a-f]{40}$/, 'Missing approved release commit')
  assert.match(image.digest, /^sha256:[0-9a-f]{64}$/, 'Missing approved registry digest')
  assert.match(inventory.pair, /^[a-z][a-z0-9-]{0,30}[a-z0-9]$/, 'Invalid store pair')
  const excluded = exclusions(inventory)
  const directory = mkdtempSync(join(import.meta.dirname, '../node_modules', '.trial-'))
  try {
    cpSync(new URL('./trial/', import.meta.url), directory, { recursive: true })
    configurePair(directory, inventory.pair, image)
    configureNetwork(directory, excluded)
    return execFileSync('kubectl', ['kustomize', directory], { encoding: 'utf8' })
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

if (import.meta.main) {
  const inventory = JSON.parse(readFileSync(process.argv[2], 'utf8'))
  writeFileSync(process.argv[3], render(inventory), { flag: 'wx', mode: 0o600 })
}
