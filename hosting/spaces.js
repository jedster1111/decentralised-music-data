import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const state = 'cluster.tfstate'
const lock = state + '.tflock'

export function bucketName(name) {
  assert.match(name, /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/)
  return name
}

function version(value) {
  assert.match(value, /^[a-zA-Z0-9._~+/-]{1,1024}$/)
  assert.notEqual(value, 'null')
  return value
}

// This trial owns a dedicated, versioned bucket. Never infer first use
// from a 404, a deleted object or a partial listing.
export function stateVersion({ Name, IsTruncated, Versions = [], DeleteMarkers = [] }, bucket) {
  assert.equal(Name, bucket)
  assert.equal(IsTruncated, false)
  assert.ok(Array.isArray(Versions) && Array.isArray(DeleteMarkers))
  const entries = [...Versions, ...DeleteMarkers]
  if (!entries.length) return 'empty'
  for (const item of entries) {
    assert.ok(item.Key === state || item.Key === lock)
    assert.equal(typeof item.IsLatest, 'boolean')
    version(item.VersionId)
  }
  const latest = (item) => item.IsLatest
  const current = entries.filter(latest)
  assert.equal(current.length, new Set(entries.map((item) => item.Key)).size)
  const active = current.filter((item) => item.Key === state)
  assert.equal(active.length, 1)
  assert.ok(Versions.includes(active[0]))
  // A normal unlock leaves a delete marker on the lock object.
  assert.ok(!Versions.some((item) => item.Key === lock && latest(item)))
  assert.notEqual(active[0].VersionId, 'empty')
  return active[0].VersionId
}

function aws(bucket, operation, ...args) {
  const { AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, PATH, SystemRoot, TEMP, TMP } = process.env
  assert.ok(AWS_ACCESS_KEY_ID && AWS_SECRET_ACCESS_KEY)
  const output = execFileSync(
    'aws',
    [
      's3api',
      operation,
      '--bucket',
      bucketName(bucket),
      ...args,
      '--endpoint-url',
      'https://lon1.digitaloceanspaces.com',
      '--region',
      'us-east-1',
      '--output',
      'json',
      '--no-paginate',
      '--no-cli-pager',
    ],
    {
      stdio: 'pipe',
      timeout: 60000,
      env: {
        PATH,
        SystemRoot,
        TEMP,
        TMP,
        AWS_ACCESS_KEY_ID,
        AWS_SECRET_ACCESS_KEY,
        AWS_REQUEST_CHECKSUM_CALCULATION: 'when_required',
        AWS_RESPONSE_CHECKSUM_VALIDATION: 'when_required',
        AWS_EC2_METADATA_DISABLED: 'true',
      },
    },
  )
  return JSON.parse(output)
}

export function readSnapshot(bucket, request = aws) {
  assert.equal(request(bucket, 'get-bucket-versioning').Status, 'Enabled')
  const page = request(bucket, 'list-object-versions')
  const state = stateVersion(page, bucket)
  const locks = (page.Versions ?? []).filter((item) => item.Key === lock)
  const release = page.DeleteMarkers?.find((item) => item.Key === lock && item.IsLatest)
  return { state, locks: locks.map((item) => item.VersionId), released: release?.VersionId }
}

function temporaryFile(operation) {
  const dir = mkdtempSync(join(tmpdir(), 'spaces-'))
  try {
    return operation(join(dir, 'object'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

export function planStore(request = aws) {
  const bucket = bucketName(process.env.PLAN_BUCKET)
  assert.equal(request(bucket, 'get-bucket-versioning').Status, 'Enabled')
  return {
    put(key, bytes) {
      return temporaryFile((file) => {
        writeFileSync(file, bytes, { mode: 0o600 })
        const upload = () =>
          request(
            bucket,
            'put-object',
            '--key',
            key,
            '--if-none-match',
            '*',
            '--acl',
            'private',
            '--body',
            file,
          )
        const saved = version(upload().VersionId)
        if (key.endsWith('/receipt.json')) {
          // Test the lock's conditional write on the receipt, never on live state.
          assert.throws(upload, (error) =>
            error.stderr?.toString().includes('(PreconditionFailed)'),
          )
          assert.equal(request(bucket, 'head-object', '--key', key).VersionId, saved)
        }
        return saved
      })
    },
    get(key, expected) {
      return temporaryFile((file) => {
        const selector = expected === undefined ? [] : ['--version-id', version(expected)]
        const result = request(bucket, 'get-object', '--key', key, ...selector, file)
        const actual = version(result.VersionId)
        if (expected !== undefined) assert.equal(actual, expected)
        return readFileSync(file)
      })
    },
  }
}
