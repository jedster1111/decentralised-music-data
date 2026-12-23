import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'

const common = [
  'shared/',
  'lexicons/',
  'package.json',
  'package-lock.json',
  'hosting/kubernetes/deployment.js',
]
const browser = [
  'docker/browser.Dockerfile',
  'docker/Caddyfile',
  'scripts/oauthMetadata.js',
  'tsconfig.json',
  'hosting/check-browser.sh',
  'hosting/kubernetes/browser/',
]
const inputs = {
  player: [
    ...browser,
    'apps/player/',
    'examples/library/',
    'scripts/localCatalogue.js',
    'scripts/starterCatalogue.js',
    'hosting/kubernetes/player/',
  ],
  artist: [...browser, 'apps/artist/', 'hosting/kubernetes/artist/'],
  catalogue: [
    'apps/catalogue/',
    'docker/catalogue.Dockerfile',
    'docker/catalogue.Dockerfile.dockerignore',
    'docker/catalogue.config.js',
    'hosting/kubernetes/workloads/catalogue/',
  ],
}

export function affected(app, files) {
  const paths = [...common, ...inputs[app]]
  return files.some(
    (file) =>
      !file.endsWith('.md') &&
      paths.some((path) => (path.endsWith('/') ? file.startsWith(path) : file === path)),
  )
}

export async function promotedRevision(packageName) {
  const auth = await fetch(
    `https://ghcr.io/token?service=ghcr.io&scope=repository:${packageName}:pull`,
  )
  if (!auth.ok) throw new Error(`Anonymous GHCR authentication failed (${auth.status})`)
  const { token } = await auth.json()
  const response = await fetch(`https://ghcr.io/v2/${packageName}/manifests/deployment`, {
    headers: {
      Authorization: 'Bearer ' + token,
      Accept: 'application/vnd.oci.image.manifest.v1+json',
    },
  })
  const manifest = await response.json()
  // These packages already contain public images. Only an absent tag means first release.
  if (response.status === 404 && manifest.errors?.[0]?.code === 'MANIFEST_UNKNOWN') return null
  if (!response.ok) throw new Error(`Cannot read ${packageName}:deployment (${response.status})`)
  const revision = manifest.annotations?.['org.opencontainers.image.revision']
  const match = /^main@sha1:([a-f0-9]{40})$/.exec(revision)
  if (!match) throw new Error(`Invalid promoted revision for ${packageName}`)
  return match[1]
}

if (import.meta.main) {
  const app = process.argv[2]
  const { GITHUB_REPOSITORY, GITHUB_SHA, GITHUB_OUTPUT } = process.env
  const previous = await promotedRevision(`${GITHUB_REPOSITORY}/${app}`)
  let publish = true
  if (previous) {
    // Include both paths of a rename. Each app may have missed different pushes.
    const files = execFileSync(
      'git',
      ['diff', '--no-renames', '--name-only', '-z', previous, GITHUB_SHA],
      {
        encoding: 'utf8',
      },
    )
    publish = affected(app, files.split('\0'))
  }
  console.log(app, previous ?? 'first release', publish ? '→ ' + GITHUB_SHA : 'unchanged')
  appendFileSync(GITHUB_OUTPUT, `publish=${publish}\n`)
}
