import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { parseAllDocuments, stringify } from 'yaml'

const images = {
  'source-controller': 'sha256:bd319b86a104e1e9ead3b72031f6c34effb667d05392e5ac6dda2b3ada53637d',
  'kustomize-controller': 'sha256:1602681c9415de22d3dd9164b9e12713716e82856e1010c383b5f6dd3d5ccf4d',
}

// Use the CLI's embedded release. Never install its cluster-wide roles or bindings.
const upstream = execFileSync(
  'flux',
  [
    'install',
    '--export',
    '--watch-all-namespaces=false',
    '--components=source-controller,kustomize-controller',
  ],
  { encoding: 'utf8' },
)
assert.match(upstream, /# Flux Version: v2\.10\.2\r?\n/)

function controller(resource) {
  const name = resource.metadata.name
  const pod = resource.spec.template.spec
  const [manager] = pod.containers
  assert.equal(manager.image, 'ghcr.io/fluxcd/' + name + ':v1.10.3')
  manager.image += '@' + images[name]
  manager.resources.requests.cpu = '15m'
  manager.resources.limits = { cpu: '300m', memory: '192Mi' }
  manager.args.push('--concurrent=1')
  if (name === 'kustomize-controller') {
    manager.args.push(
      '--no-cross-namespace-refs',
      '--no-remote-bases',
      '--default-service-account=default',
      '--feature-gates=DisableConfigWatchers=true',
    )
  }
  delete pod.priorityClassName
  resource.spec.strategy = { type: 'Recreate' }
}

const resources = parseAllDocuments(upstream)
  .map((doc) => doc.toJS())
  .filter(
    ({ kind, metadata }) =>
      ['Namespace', 'CustomResourceDefinition', 'ServiceAccount', 'Service', 'Deployment'].includes(
        kind,
      ) ||
      (kind === 'NetworkPolicy' && metadata.name === 'allow-egress'),
  )
const deployments = resources.filter(({ kind }) => kind === 'Deployment')
assert.deepEqual(deployments.map((r) => r.metadata.name).sort(), Object.keys(images).sort())
for (const deployment of deployments) controller(deployment)
console.log(
  resources.map((resource) => stringify(resource)).join('---\n') +
    '---\n' +
    readFileSync(new URL('permissions.yaml', import.meta.url), 'utf8'),
)
