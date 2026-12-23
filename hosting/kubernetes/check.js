import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { rootCertificates } from 'node:tls'
import { parse, parseAllDocuments } from 'yaml'
import { destination, publicDestination, specialRanges } from '../../scripts/tapProxy.js'
import { deployment } from './deployment.js'
import { probes } from './probes.js'
import release from './release.json' with { type: 'json' }
import { exclusions, render } from './render.js'
import { progress } from './watch.js'

// Offline only. The observed 008B local manifest exercises digest substitution.
// Nothing in this file writes an installable release.
const fixture = {
  source: '521814d5192c63e46a746c2b6a38b406529026a0',
  digest: 'sha256:90327c8dc5f42620114d7d9cf6a87397c734093a543ae587a0a99ec99653fc78',
}
const inventory = {
  pair: 'music-data-01',
  nodes: ['10.0.0.1', '8.8.8.8'],
  api: ['8.8.4.4'],
  admin: ['1.1.1.1'],
}
const excluded = ['1.1.1.1', '8.8.4.4', '8.8.8.8']
const bootstrap = execFileSync('kubectl', ['kustomize', 'bootstrap'], {
  cwd: import.meta.dirname,
  encoding: 'utf8',
})

function documents(text) {
  return parseAllDocuments(text).map((doc) => {
    assert.deepEqual(doc.errors, [])
    return doc.toJS()
  })
}

for (const key of ['nodes', 'api', 'admin']) {
  for (const value of [undefined, [], ['10.1.1.1'], ['8.8.8.8', '::1']]) {
    assert.throws(() => exclusions({ ...inventory, [key]: value }))
  }
}
assert.throws(() => render({ ...inventory, pair: 'bad/pair' }, fixture))
assert.throws(() => render(inventory, { ...fixture, digest: 'latest' }))
if (release.source === null && release.digest === null) assert.throws(() => render(inventory))
const approved = release.source === null && release.digest === null ? fixture : release
const workloads = documents(render(inventory, approved))
const ambiguous = documents(render({ ...inventory, pair: 'on' }, approved))
for (const resource of ambiguous) assert.equal(resource.metadata.labels.pair, 'on')
const all = [...documents(bootstrap), ...workloads]
function find(kind, name) {
  const items = all.filter((x) => x.kind === kind && x.metadata.name === name)
  assert.equal(items.length, 1, kind + ' ' + name)
  return items[0]
}

function checkTapRoots(pod, container) {
  const volume = pod.volumes[1]
  const roots = find('ConfigMap', volume.configMap.name)
  assert.match(roots.metadata.name, /^tap-roots-[a-z0-9]+$/)
  assert.equal(roots.immutable, true)
  assert.equal(roots.binaryData, undefined)
  assert.deepEqual(Object.keys(roots.data), ['roots.pem'])
  assert.ok(roots.data['roots.pem'] === rootCertificates.join('\n') + '\n')
  assert.deepEqual(volume, { name: 'tap-roots', configMap: { name: roots.metadata.name } })
  assert.deepEqual(container.volumeMounts, [
    { name: 'data', mountPath: '/data' },
    { name: 'tap-roots', mountPath: '/tap-roots', readOnly: true },
  ])
  assert.deepEqual(
    container.env.filter(({ name }) => name.startsWith('SSL_CERT_')),
    [
      { name: 'SSL_CERT_FILE', value: '/tap-roots/roots.pem' },
      { name: 'SSL_CERT_DIR', value: '/tap-roots' },
    ],
  )
}

assert.equal(all.length, 20)
assert.equal(
  find('Namespace', 'music-data').metadata.labels['pod-security.kubernetes.io/enforce'],
  'restricted',
)
assert.deepEqual(find('NetworkPolicy', 'isolate').spec, {
  podSelector: {},
  policyTypes: ['Ingress', 'Egress'],
})
assert.deepEqual(find('CiliumNetworkPolicy', 'deny-hosts').spec, {
  endpointSelector: {},
  egressDeny: [{ toEntities: ['host', 'remote-node', 'kube-apiserver'] }],
})
for (const resource of all.filter((r) => r.kind !== 'Namespace'))
  assert.equal(resource.metadata.namespace, 'music-data')
for (const resource of workloads) assert.equal(resource.metadata.labels.pair, inventory.pair)

const local = parse(readFileSync(new URL('../../compose.yaml', import.meta.url), 'utf8'))
const discovery = parse(
  readFileSync(new URL('../../compose.discovery.yaml', import.meta.url), 'utf8'),
)
const catalogue = 'ghcr.io/jedster1111/decentralised-music-data/catalogue@' + approved.digest
const env = {}
for (const [name, port] of Object.entries({ tap: 2480, catalogue: 8787, proxy: 3128 })) {
  assert.equal(find('ServiceAccount', name).automountServiceAccountToken, false)
  assert.deepEqual(find('Service', name).spec, {
    type: 'ClusterIP',
    selector: { app: name },
    ports: [{ port }],
  })
  const deployment = find('Deployment', name).spec
  assert.equal(deployment.replicas, 0)
  assert.equal(deployment.strategy.type, 'Recreate')
  assert.deepEqual(deployment.template.metadata.labels, { app: name, pair: inventory.pair })
  const pod = deployment.template.spec
  assert.equal(pod.containers.length, 1)
  assert.equal(pod.serviceAccountName, name)
  assert.equal(pod.automountServiceAccountToken, false)
  assert(!pod.hostNetwork && !pod.hostPID && !pod.initContainers)
  assert.equal(pod.securityContext.runAsNonRoot, true)
  assert.equal(pod.securityContext.seccompProfile.type, 'RuntimeDefault')
  assert.equal(pod.terminationGracePeriodSeconds, 45)
  const [container] = pod.containers
  assert.equal(container.image, name === 'tap' ? local.services.tap.image : catalogue)
  assert.deepEqual(container.securityContext, {
    allowPrivilegeEscalation: false,
    readOnlyRootFilesystem: true,
    capabilities: { drop: ['ALL'] },
  })
  assert(!container.ports && container.readinessProbe && container.livenessProbe)
  for (const resource of ['cpu', 'memory', 'ephemeral-storage']) {
    assert(container.resources.limits[resource] && container.resources.requests[resource])
  }
  env[name] = Object.fromEntries((container.env ?? []).map((v) => [v.name, v.value]))
  assert.equal(pod.volumes.length, name === 'tap' ? 2 : 1)
  if (name === 'tap') checkTapRoots(pod, container)
  if (name === 'proxy') {
    const code = find('ConfigMap', pod.volumes[0].configMap.name)
    assert(code.immutable && container.volumeMounts[0].readOnly)
    assert.deepEqual(JSON.parse(code.data['excluded.json']), excluded)
    assert.deepEqual(container.command, ['/node', '/proxy/upstream.js'])
  } else {
    const claim = name + '-' + inventory.pair
    assert.deepEqual(pod.volumes[0], { name: 'data', persistentVolumeClaim: { claimName: claim } })
    const storage = find('PersistentVolumeClaim', claim).spec
    assert.deepEqual(storage.accessModes, ['ReadWriteOncePod'])
    assert.equal(storage.storageClassName, 'do-block-storage-retain')
    if (name === 'catalogue')
      assert.deepEqual(container.args, ['discover', '/data/catalogue.sqlite'])
  }
}

assert.equal(env.catalogue.CATALOGUE_PORT, '8787')
assert.equal(env.catalogue.CATALOGUE_TAP_URL, 'http://$(TAP_SERVICE_HOST):2480')
assert.equal(env.tap.TAP_NO_REPLAY, 'false')
assert.equal(env.tap.TAP_BIND, '$(POD_IP):2480')
for (const key of ['HTTPS_PROXY', 'HTTP_PROXY'])
  assert.equal(env.tap[key], 'http://$(PROXY_SERVICE_HOST):3128')
for (const [key, value] of Object.entries(discovery.services.tap.environment))
  assert.equal(env.tap[key], value)

const selector = (app) => ({ podSelector: { matchLabels: { app } } })
const outbound = (app, port) => [{ to: [selector(app)], ports: [{ port, protocol: 'TCP' }] }]
const inbound = (app, port) => [{ from: [selector(app)], ports: [{ port, protocol: 'TCP' }] }]
// Kustomize can rewrite the source pod selector as well as the destination.
const edge = documents(
  execFileSync('kubectl', ['kustomize', 'edge'], {
    cwd: import.meta.dirname,
    encoding: 'utf8',
  }),
)
const edgePolicy = (name) =>
  edge.find((r) => r.kind === 'NetworkPolicy' && r.metadata.name === name).spec
const browsers = ['artist', 'player']
const subscriptions = documents(readFileSync(new URL('flux/apps.yaml', import.meta.url), 'utf8'))
for (const app of [...browsers, 'catalogue']) {
  const image = 'ghcr.io/jedster1111/decentralised-music-data/' + app + '@' + approved.digest
  const release = deployment(app, image, approved.source)
  const pod = release.spec.template.spec
  const [container] = pod.containers
  assert.equal(container.image, image)
  assert.equal(release.spec.replicas, 1)
  assert.equal(release.spec.strategy.type, 'Recreate')
  assert.deepEqual(release.spec.selector.matchLabels, { app })
  assert.equal(pod.automountServiceAccountToken, false)
  assert.equal(pod.securityContext.runAsUser, 10001)
  assert.equal(pod.securityContext.seccompProfile.type, 'RuntimeDefault')
  assert.deepEqual(container.securityContext, {
    allowPrivilegeEscalation: false,
    capabilities: { drop: ['ALL'] },
    readOnlyRootFilesystem: true,
  })
  assert(!pod.initContainers && !pod.hostNetwork && !pod.hostPID)
  assert(!container.envFrom && !container.env?.some((entry) => entry.valueFrom))
  if (app === 'catalogue') {
    const installed = find('Deployment', app)
    assert.deepEqual(release, { ...installed, spec: { ...installed.spec, replicas: 1 } })
    assert.notEqual(pod.enableServiceLinks, false)
    assert.deepEqual(container.volumeMounts, [{ name: 'data', mountPath: '/data' }])
  } else {
    assert.equal(pod.enableServiceLinks, false)
    assert(!pod.serviceAccountName && !pod.volumes && !container.volumeMounts)
    assert.deepEqual(release.spec.template.metadata.labels, { app })
  }
  const role = subscriptions.find((r) => r.kind === 'Role' && r.metadata.name === 'release-' + app)
  assert.deepEqual(role.rules, [
    {
      apiGroups: ['apps'],
      resources: ['deployments'],
      resourceNames: [release.metadata.name],
      verbs: ['get', 'patch'],
    },
  ])
  const subscription = subscriptions.find(
    (r) => r.kind === 'Kustomization' && r.metadata.name === app,
  )
  assert.equal(subscription.spec.serviceAccountName, app)
  assert.deepEqual(subscription.spec.sourceRef, { kind: 'OCIRepository', name: app })
  assert.equal(subscription.spec.prune, false)
  assert.equal(subscription.spec.force, false)
  assert.equal(subscription.spec.wait, true)
}
for (const app of browsers) {
  assert.deepEqual(edgePolicy('edge-to-' + app), {
    ...selector(app),
    policyTypes: ['Ingress'],
    ingress: inbound('edge', 8080),
  })
}
const browserTraffic = edgePolicy('edge').egress.find((rule) =>
  rule.ports.some((p) => p.port === 8080),
)
assert.deepEqual(browserTraffic, {
  to: browsers.map(selector),
  ports: [{ port: 8080, protocol: 'TCP' }],
})
assert.deepEqual(find('NetworkPolicy', 'catalogue').spec, {
  ...selector('catalogue'),
  policyTypes: ['Egress'],
  egress: outbound('tap', 2480),
})
assert.deepEqual(find('NetworkPolicy', 'tap').spec, {
  ...selector('tap'),
  policyTypes: ['Ingress', 'Egress'],
  ingress: inbound('catalogue', 2480),
  egress: outbound('proxy', 3128),
})
assert.deepEqual(find('NetworkPolicy', 'proxy').spec, {
  ...selector('proxy'),
  policyTypes: ['Ingress'],
  ingress: inbound('tap', 3128),
})
const except = [...specialRanges, ...excluded.map((ip) => ip + '/32')]
assert.deepEqual(find('NetworkPolicy', 'public-https').spec, {
  ...selector('proxy'),
  policyTypes: ['Egress'],
  egress: [
    {
      to: [
        {
          namespaceSelector: { matchLabels: { 'kubernetes.io/metadata.name': 'kube-system' } },
          podSelector: { matchLabels: { 'k8s-app': 'kube-dns' } },
        },
      ],
      ports: [
        { port: 53, protocol: 'UDP' },
        { port: 53, protocol: 'TCP' },
      ],
    },
    { to: [{ ipBlock: { cidr: '0.0.0.0/0', except } }], ports: [{ port: 443, protocol: 'TCP' }] },
  ],
})
for (const pod of probes(workloads)) {
  assert(!pod.spec.volumes && !pod.spec.automountServiceAccountToken)
  assert.equal(pod.spec.containers[0].image, catalogue)
}

const authority = 'artist.example:443'
const answer = '9.9.9.9'
assert.equal(await destination(authority, () => [answer]), undefined)
assert.equal(await publicDestination(authority, excluded, () => [answer]), answer)
for (const key of [
  'localhost:443',
  'user@host.org:443',
  'artist.example:80',
  '10.0.0.1:443',
  'a..b:443',
  '[::1]:443',
  'kubernetes.default.svc.cluster.local:443',
]) {
  assert.equal(
    await publicDestination(key, excluded, () => assert.fail('unexpected DNS')),
    undefined,
  )
}
for (const ip of [
  ...excluded,
  '10.1.1.1',
  '127.0.0.1',
  '169.254.169.254',
  '100.64.0.1',
  '172.16.0.1',
  '192.168.0.1',
  '::ffff:8.8.8.8',
]) {
  let calls = 0
  const resolve = () => (++calls === 1 ? [answer] : [answer, ip])
  assert.equal(await publicDestination(authority, excluded, resolve), answer)
  assert.equal(await publicDestination(authority, excluded, resolve), undefined)
  assert.equal(calls, 2)
}
const first = progress(12, undefined, 0)
assert.equal(progress(12, first, 59000), first)
assert.throws(() => progress(12, first, 60000))
assert.throws(() => progress(11, first, 1000))
assert.throws(() => progress(NaN, first, 1000))
assert.equal(progress(13, first, 60000).cursor, 13)
console.log('Music data workload checks passed. Offline rendering only.')
