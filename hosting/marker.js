// This entry point only runs in protected GitHub Actions jobs.
// Never relay an exception, tool output or any file content to the workflow.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { seal, openPlan } from './review.js'
import { bucketName, planStore, readSnapshot } from './spaces.js'

const repository = 'jedster1111/decentralised-music-data'
const planFile = 'marker.tfplan'
const digest = (value) => createHash('sha256').update(value).digest('hex')

export function checkRun(env, mode) {
  assert.ok(['plan', 'apply', 'recheck'].includes(mode))
  assert.equal(env.GITHUB_ACTIONS, 'true')
  assert.equal(env.RUNNER_ENVIRONMENT, 'github-hosted')
  assert.equal(env.RUNNER_DEBUG, undefined)
  assert.equal(env.GITHUB_EVENT_NAME, 'workflow_dispatch')
  assert.equal(env.GITHUB_REPOSITORY, repository)
  assert.equal(env.GITHUB_REF, 'refs/heads/main')
  assert.equal(env.GITHUB_RUN_ATTEMPT, '1')
  assert.match(env.GITHUB_RUN_ID, /^[1-9][0-9]*$/)
  assert.match(env.GITHUB_SHA, /^[a-f0-9]{40}$/)
  assert.equal(env.REVISION, env.GITHUB_SHA)
  assert.ok(['true', 'false'].includes(env.FIRST_USE))
  assert.notEqual(bucketName(env.STATE_BUCKET), bucketName(env.PLAN_BUCKET))
}

function checkTip(sha) {
  const { GH_TOKEN, PATH, HOME } = process.env
  const api = (path) =>
    JSON.parse(
      execFileSync('gh', ['api', 'repos/' + repository + path], {
        stdio: 'pipe',
        timeout: 30000,
        env: { GH_TOKEN, PATH, HOME },
      }),
    )
  const [run] = api(
    '/actions/workflows/check.yml/runs?branch=main&event=push&per_page=1&head_sha=' + sha,
  ).workflow_runs
  assert.equal(run.head_sha, sha)
  assert.equal(run.conclusion, 'success')
  assert.ok(Number.isSafeInteger(run.id))
  const { jobs } = api('/actions/runs/' + run.id + '/jobs')
  for (const name of ['check', 'validate']) {
    assert.ok(jobs.some((job) => job.name === name && job.conclusion === 'success'))
  }
  assert.equal(api('/git/ref/heads/main').object.sha, sha)
}

// Only this isolated module is copied to the same absolute path on each runner.
// No external providers, CLI arguments from callers or shared plugin caches.
function markerTools(context) {
  const { RUNNER_TEMP, PATH, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_SSE_CUSTOMER_KEY } =
    process.env
  assert.ok(AWS_ACCESS_KEY_ID && AWS_SECRET_ACCESS_KEY)
  const cwd = join(RUNNER_TEMP, 'spaces-marker')
  mkdirSync(cwd, { mode: 0o700 })
  copyFileSync(new URL('./marker/main.tf', import.meta.url), join(cwd, 'main.tf'))
  writeFileSync(join(cwd, 'state.s3.tfbackend'), 'bucket = "' + context.bucket + '"\n', {
    mode: 0o600,
  })
  const env = {
    PATH,
    HOME: cwd,
    TF_IN_AUTOMATION: '1',
    CHECKPOINT_DISABLE: '1',
    TF_VAR_run: context.run,
    AWS_ACCESS_KEY_ID,
    AWS_SECRET_ACCESS_KEY,
    AWS_SSE_CUSTOMER_KEY,
  }
  return {
    terraform: (args) => spawnSync('terraform', args, { cwd, env, stdio: 'pipe', timeout: 120000 }),
    write: (bytes) => writeFileSync(join(cwd, planFile), bytes, { flag: 'wx', mode: 0o600 }),
    read: () => readFileSync(join(cwd, planFile)),
    snapshot: () => readSnapshot(context.bucket),
    tip: () => checkTip(context.sha),
    store: planStore(),
    seal,
    openPlan,
  }
}

function invoke(tools, args, expected = 0) {
  const { status, error, stdout } = tools.terraform(args)
  assert.ok(!error && status === expected)
  return stdout
}

function review(tools, context) {
  const json = JSON.parse(invoke(tools, ['show', '-json', planFile]))
  assert.equal(json.terraform_version, '1.17.3')
  assert.equal(json.resource_changes.length, 1)
  const [marker] = json.resource_changes
  assert.equal(marker.address, 'terraform_data.marker')
  assert.equal(marker.provider_name, 'terraform.io/builtin/terraform')
  assert.deepEqual(marker.change.actions, [context.state === 'empty' ? 'create' : 'update'])
  assert.equal(marker.change.after.input, context.run)
  return invoke(tools, ['show', '-no-color', planFile])
}

function apply(tools, context, receipt) {
  assert.match(receipt, /^[a-f0-9]{64}$/)
  const saved = tools.openPlan(tools.store, context, receipt)
  tools.write(saved.plan)
  assert.ok(review(tools, context).equals(saved.review))
  tools.tip()
  const before = tools.snapshot()
  assert.equal(before.state, context.state)
  assert.ok(Date.now() < saved.expires)
  invoke(tools, ['apply', '-input=false', '-lock=true', '-lock-timeout=0s', planFile])
  const after = tools.snapshot()
  assert.ok(after.state !== 'empty' && after.state !== context.state)
  assert.ok(after.released && after.released !== before.released)
  assert.ok(after.locks.some((id) => !before.locks.includes(id)))
  return 'applied=' + digest(after.state)
}

export function rehearse(mode, env, toolsFor = markerTools) {
  checkRun(env, mode)
  assert.match(env.AWS_SSE_CUSTOMER_KEY, /^[a-zA-Z0-9+/]{43}=$/)
  const config = {
    run: env.GITHUB_RUN_ID,
    sha: env.GITHUB_SHA,
    bucket: env.STATE_BUCKET,
    plans: env.PLAN_BUCKET,
    // On first use there's no prior ciphertext to detect mismatched keys.
    keyHash: digest(Buffer.from(env.AWS_SSE_CUSTOMER_KEY, 'base64')),
  }
  const tools = toolsFor(config)
  tools.tip()
  const context = { ...config, state: tools.snapshot().state }
  if (mode === 'recheck') {
    assert.notEqual(context.state, 'empty')
    assert.equal(digest(context.state), env.APPLIED)
  } else {
    assert.equal(context.state === 'empty', env.FIRST_USE === 'true')
  }
  invoke(tools, [
    'init',
    '-input=false',
    '-backend-config=state.s3.tfbackend',
    '-lockfile=readonly',
  ])
  if (mode === 'apply') return apply(tools, context, env.RECEIPT)

  // The planner has no state write access. Serialized jobs and version checks
  // bracket this read. Only the approved apply may acquire the actual lock.
  invoke(
    tools,
    ['plan', '-input=false', '-lock=false', '-detailed-exitcode', '-out=' + planFile],
    mode === 'plan' ? 2 : 0,
  )
  assert.equal(tools.snapshot().state, context.state)
  if (mode === 'recheck') return
  const receipt = tools.seal(tools.store, context, tools.read(), review(tools, context))
  assert.match(receipt, /^[0-9a-f]{64}$/)
  return 'receipt=' + receipt
}

if (import.meta.main) {
  try {
    process.umask(0o077)
    const output = rehearse(process.argv[2], process.env)
    if (output) appendFileSync(process.env.GITHUB_OUTPUT, output + '\n')
    if (output?.startsWith('receipt='))
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, output + '\n')
  } catch {
    console.error(
      'Marker rehearsal stopped. Check approvals, versions and lock privately before retrying.',
    )
    process.exitCode = 1
  }
}
