import childProcess from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'

const lifetime = 60 * 60 * 1000
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const encode = (data) => Buffer.from(JSON.stringify(data))

function requireValid(condition) {
  if (!condition) throw new Error('Invalid private review')
}

// Never relay CLI diagnostics, storage errors or malformed JSON to Actions.
function privately(operation) {
  try {
    return operation()
  } catch {
    throw new Error('Private plan verification failed')
  }
}

function prefix(run, sha) {
  requireValid(typeof run === 'string' && /^[1-9]\d{0,19}$/.test(run))
  requireValid(typeof sha === 'string' && /^[a-f0-9]{40}$/.test(sha))
  return `review/${run}/1/`
}

function validVersion(value) {
  return typeof value === 'string' && value.trim() !== '' && value !== 'null'
}

function checkContext({ state, bucket, plans }) {
  requireValid(
    validVersion(state) && validVersion(bucket) && validVersion(plans) && bucket !== plans,
  )
}

function age(args, input) {
  const { error, status, stdout } = childProcess.spawnSync('age', args, {
    input,
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot },
    timeout: 30000,
    maxBuffer: 8 * 1024 * 1024,
  })
  requireValid(!error && status === 0 && stdout.length > 0)
  return stdout
}

function encrypt(input, ...recipients) {
  requireValid(recipients.every((r) => /^age1(?:pq1)?[02-9ac-hj-np-z]+$/.test(r)))
  return age(['-e', ...recipients.flatMap((r) => ['-r', r])], input)
}

function decryptForApply(ciphertext) {
  // age reads the identity from stdin. Only ciphertext goes to disk.
  const identity = process.env.AGE_APPLY_IDENTITY?.trim()
  requireValid(/^AGE-SECRET-KEY-(?:PQ-)?1[02-9AC-HJ-NP-Z]+$/.test(identity))
  const dir = mkdtempSync(join(tmpdir(), 'private-review-'))
  try {
    const path = join(dir, 'input.age')
    writeFileSync(path, ciphertext, { flag: 'wx', mode: 0o600 })
    return age(['-d', '-i', '-', path], Buffer.from(identity + '\n'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function publish(store, key, ciphertext) {
  const version = store.put(key, ciphertext)
  requireValid(validVersion(version))
  return { version, digest: hash(ciphertext) }
}

export function seal(store, context, plan, review) {
  return privately(() => {
    const path = prefix(context.run, context.sha)
    checkContext(context)
    const { AGE_APPLY_RECIPIENT: apply, AGE_REVIEW_RECIPIENT: operator } = process.env
    requireValid(apply !== operator && Buffer.isBuffer(plan) && plan.length > 0)
    requireValid(apply.startsWith('age1pq1') === operator.startsWith('age1pq1'))
    requireValid(Buffer.isBuffer(review) && review.length > 0)
    const created = Date.now()
    const report = encode({
      context,
      attempt: 1,
      created,
      expires: created + lifetime,
      planHash: hash(plan),
      reviewHash: hash(review),
      review: review.toString('base64'),
    })
    const binary = encrypt(plan, apply)
    const shared = encrypt(report, operator, apply)
    const receipt = encode({
      plan: publish(store, path + 'plan.age', binary),
      review: publish(store, path + 'review.age', shared),
    })
    publish(store, path + 'receipt.json', receipt)
    return hash(receipt)
  })
}

function download(store, key, { version, digest }) {
  requireValid(validVersion(version))
  const data = store.get(key, version)
  requireValid(hash(data) === digest)
  return data
}

function verify(store, run, sha, digest, decrypt) {
  const path = prefix(run, sha)
  const receipt = store.get(path + 'receipt.json')
  requireValid(hash(receipt) === digest)
  const versions = JSON.parse(receipt)
  const binary = download(store, path + 'plan.age', versions.plan)
  const encrypted = download(store, path + 'review.age', versions.review)
  const report = JSON.parse(decrypt(encrypted))
  const { context, attempt, created, expires, planHash, reviewHash } = report
  checkContext(context)
  requireValid(context.run === run && context.sha === sha && attempt === 1)
  const now = Date.now()
  requireValid(
    Number.isSafeInteger(created) &&
      expires === created + lifetime &&
      created <= now &&
      now < expires,
  )
  const review = Buffer.from(report.review, 'base64')
  requireValid(hash(review) === reviewHash && /^[a-f0-9]{64}$/.test(planHash))
  return { context, binary, planHash, review, expires }
}

export function openPlan(store, context, digest) {
  return privately(() => {
    const data = verify(store, context.run, context.sha, digest, decryptForApply)
    requireValid(isDeepStrictEqual(context, data.context))
    const plan = decryptForApply(data.binary)
    requireValid(hash(plan) === data.planHash && Date.now() < data.expires)
    return { plan, review: data.review, expires: data.expires }
  })
}

export function verifyReview(store, run, sha, digest) {
  return privately(() => {
    const identity = process.env.AGE_REVIEW_IDENTITY_FILE
    requireValid(isAbsolute(identity))
    const data = verify(store, run, sha, digest, (input) => age(['-d', '-i', identity], input))
    requireValid(data.context.plans === process.env.PLAN_BUCKET)
    const text = new TextDecoder('utf-8', { fatal: true }).decode(data.review)
    requireValid(!/[\p{Cc}\p{Bidi_Control}]/u.test(text.replace(/[\n\t]/g, '')))
    return { text, expires: new Date(data.expires).toISOString(), context: data.context }
  })
}

if (import.meta.main) {
  try {
    requireValid(process.stdout.isTTY && !process.env.CI && process.argv.length === 5)
    const [run, sha, digest] = process.argv.slice(2)
    const { planStore } = await import('./spaces.js')
    const { text, expires, context } = verifyReview(planStore(), run, sha, digest)
    console.log(
      'Run %s, attempt 1, commit %s, expires %s\nReceipt %s\nState bucket and version %s\nCluster settings %s\n%s',
      run,
      sha,
      expires,
      digest,
      JSON.stringify([context.bucket, context.state]),
      JSON.stringify(context.cluster),
      text,
    )
  } catch {
    console.error('Cannot verify this private review. Withhold approval.')
    process.exitCode = 1
  }
}
