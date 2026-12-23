import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { parseAllDocuments, stringify } from 'yaml'

const pair = 'music-data-01'

export function deployment(app, image, source) {
  assert.ok(['player', 'artist', 'catalogue'].includes(app))
  const repository = 'ghcr.io/jedster1111/decentralised-music-data/' + app
  assert.ok(image.startsWith(repository + '@'))
  assert.match(image.slice(repository.length), /^@sha256:[a-f0-9]{64}$/)
  assert.match(source, /^[a-f0-9]{40}$/)

  const catalogue = app === 'catalogue'
  const directory = catalogue ? 'workloads/catalogue' : app
  const yaml = execFileSync('kubectl', ['kustomize', directory], {
    cwd: import.meta.dirname,
    encoding: 'utf8',
  })
  const items = parseAllDocuments(yaml)
    .map((doc) => doc.toJS())
    .filter((r) => r.kind === 'Deployment')
  assert.equal(items.length, 1)
  const [release] = items
  const { metadata, spec } = release
  assert.equal(metadata.namespace, 'music-data')
  assert.equal(metadata.name, catalogue ? app : app + '-web')
  const pod = spec.template.spec
  assert.equal(pod.containers.length, 1)
  pod.containers[0].image = image

  if (catalogue) {
    // Bind only the live writer. Installation still starts at zero with an operator-selected pair.
    spec.replicas = 1
    metadata.labels = { pair }
    spec.template.metadata.labels.pair = pair
    metadata.annotations = { 'music.jedthompson.co.uk/catalogue-source': source }
    spec.template.metadata.annotations = metadata.annotations
    pod.volumes[0].persistentVolumeClaim.claimName = 'catalogue-' + pair
  }
  return release
}

if (import.meta.main)
  process.stdout.write(
    stringify(deployment(...process.argv.slice(2)), { aliasDuplicateObjects: false }),
  )
