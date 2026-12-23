import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hash, X509Certificate } from 'node:crypto'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { isIPv4 } from 'node:net'
import { join } from 'node:path'
import { rootCertificates } from 'node:tls'
import { parse, stringify } from 'yaml'
import { publicIPv4, specialRanges } from '../../scripts/tapProxy.js'
import release from './release.json' with { type: 'json' }

const repository = 'ghcr.io/jedster1111/decentralised-music-data/catalogue'

// Affected SPKI SHA-256 values from https://aws.amazon.com/security/security-bulletins/2026-150-aws/
const affectedRoots = new Set([
  'bd153ed7b0434f6886b17bce8bbe84ed340c7132d702a8f4fa318f756ecbd6f3',
  'c619e4780ed8e0abeda24ad732567de4383a7ea941338f6d1a7d1b49ac792fe9',
  '8d417db2dd8bf5e3084d1e3f196d583849d81bdd4c00c70b9d39369e96b8c782',
])

function tapRoots() {
  // Use only the roots bundled with Node. Keep workstation trust settings local.
  assert.ok(rootCertificates.length > 0)
  for (const pem of rootCertificates) {
    const spki = new X509Certificate(pem).publicKey.export({ type: 'spki', format: 'der' })
    assert.ok(!affectedRoots.has(hash('sha256', spki)), 'Update Node before rendering Tap roots')
  }
  return rootCertificates.join('\n') + '\n'
}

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
  const directory = mkdtempSync(join(import.meta.dirname, '../node_modules', '.music-data-'))
  try {
    cpSync(new URL('./workloads/', import.meta.url), directory, { recursive: true })
    configurePair(directory, inventory.pair, image)
    configureNetwork(directory, excluded)
    writeFileSync(join(directory, 'roots.pem'), tapRoots())
    return execFileSync('kubectl', ['kustomize', directory], { encoding: 'utf8' })
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

if (import.meta.main) {
  const inventory = JSON.parse(readFileSync(process.argv[2], 'utf8'))
  writeFileSync(process.argv[3], render(inventory), { flag: 'wx', mode: 0o600 })
}
