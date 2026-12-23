import { readFileSync, writeFileSync } from 'node:fs'
import { parseAllDocuments, stringify } from 'yaml'

// Temporary stand-ins exercise the actual selectors and Service IPs with the
// writers at zero. Never mount the stores or open an event channel here.
export function probes(resources) {
  const tests = []
  const deployments = resources.filter((r) => r.kind === 'Deployment')
  const image = deployments.find((d) => d.metadata.name === 'catalogue').spec.template.spec
    .containers[0].image
  for (const app of ['tap', 'catalogue', 'unrelated']) {
    const role = app === 'unrelated' ? 'catalogue' : app
    const deployment = deployments.find((d) => d.metadata.name === role)
    const spec = structuredClone(deployment.spec.template.spec)
    delete spec.volumes
    if (app === 'unrelated') delete spec.serviceAccountName
    const { securityContext, resources } = spec.containers[0]
    const port = role === 'tap' ? 2480 : 8787
    spec.containers = [
      {
        name: 'probe',
        image,
        securityContext,
        resources,
        command: [
          '/node',
          '-e',
          "require('node:net').createServer(s=>s.end()).listen(" + port + ')',
        ],
        readinessProbe: { tcpSocket: { port } },
      },
    ]
    tests.push({
      apiVersion: 'v1',
      kind: 'Pod',
      metadata: { namespace: 'music-trial', name: 'probe-' + app, labels: { app } },
      spec,
    })
  }
  return tests
}

if (import.meta.main) {
  const resources = parseAllDocuments(readFileSync(process.argv[2], 'utf8')).map((d) => d.toJS())
  const pods = probes(resources)
  writeFileSync(process.argv[3], pods.map((p) => stringify(p)).join('---\n'), { flag: 'wx' })
}
