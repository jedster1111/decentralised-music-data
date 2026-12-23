// This entry point only runs in protected GitHub Actions jobs.
// Never relay an exception, tool output or any file content to the workflow.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { settings, checkPlan, checkInventory } from './cluster.js'
import { savePlan, openPlan } from './review.js'
import { bucketName, planStore, readSnapshot } from './spaces.js'

const repository = 'jedster1111/decentralised-music-data'
const planFile = 'cluster.tfplan'
const digest = (value) => createHash('sha256').update(value).digest('hex')

// Only fixed stage labels can reach the log. Keep tool output and errors private.
function progress(stage) {
  if (import.meta.main) console.log(stage)
}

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
  assert.equal(env.FIRST_USE, 'true')
  assert.ok(env.DIGITALOCEAN_TOKEN)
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
  assert.equal(run.head_branch, 'main')
  assert.equal(run.event, 'push')
  assert.equal(run.head_sha, sha)
  assert.equal(run.conclusion, 'success')
  assert.ok(Number.isSafeInteger(run.id))
  const { jobs } = api('/actions/runs/' + run.id + '/jobs')
  for (const name of ['check', 'validate']) {
    assert.ok(jobs.some((job) => job.name === name && job.conclusion === 'success'))
  }
  assert.equal(api('/git/ref/heads/main').object.sha, sha)
}

// Copy the module and lock to the same private path on each fresh runner.
function deployTools(context) {
  const {
    RUNNER_TEMP,
    PATH,
    AWS_ACCESS_KEY_ID,
    AWS_SECRET_ACCESS_KEY,
    AWS_SSE_CUSTOMER_KEY,
    DIGITALOCEAN_TOKEN,
  } = process.env
  assert.ok(AWS_ACCESS_KEY_ID && AWS_SECRET_ACCESS_KEY)
  const cwd = join(RUNNER_TEMP, 'music-data')
  mkdirSync(cwd, { mode: 0o700 })
  for (const file of ['main.tf', '.terraform.lock.hcl']) {
    copyFileSync(new URL('./terraform/' + file, import.meta.url), join(cwd, file))
  }
  writeFileSync(join(cwd, 'state.s3.tfbackend'), 'bucket = "' + context.bucket + '"\n', {
    mode: 0o600,
  })
  const env = {
    PATH,
    HOME: cwd,
    TF_IN_AUTOMATION: '1',
    CHECKPOINT_DISABLE: '1',
    TF_VAR_operator_ipv4: context.cluster.operator,
    TF_VAR_kubernetes_version: context.cluster.version,
    DIGITALOCEAN_TOKEN,
    AWS_ACCESS_KEY_ID,
    AWS_SECRET_ACCESS_KEY,
    AWS_SSE_CUSTOMER_KEY,
  }
  return {
    inventory: (mode) => checkInventory(DIGITALOCEAN_TOKEN, context.cluster, mode),
    terraform: (args) =>
      spawnSync('terraform', args, {
        cwd,
        env,
        stdio: 'pipe',
        timeout: args[0] === 'apply' ? 40 * 60000 : 180000,
        maxBuffer: 8 * 1024 * 1024,
      }),
    write: (bytes) => writeFileSync(join(cwd, planFile), bytes, { flag: 'wx', mode: 0o600 }),
    read: () => readFileSync(join(cwd, planFile)),
    snapshot: () => readSnapshot(context.bucket),
    tip: () => checkTip(context.sha),
    store: planStore(),
    summary: (markdown) => appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown),
  }
}

function invoke(tools, args, expected = 0) {
  const { status, error, stdout } = tools.terraform(args)
  assert.ok(!error && status === expected)
  return stdout
}

function verifyPlan(tools, context) {
  const json = JSON.parse(invoke(tools, ['show', '-json', planFile]))
  checkPlan(json, context.cluster)
}

// checkPlan accepts only this configuration. Keep all raw plan fields private.
function summary(expires) {
  const deadline = new Date(expires).toISOString().slice(0, 19).replace('T', ' ')
  return `## London cluster · 2 to add, 0 to change, 0 to destroy

- Create a dedicated VPC in LON1.
- Create a Kubernetes 1.36 cluster in that VPC with one worker (1 vCPU, 2 GiB). High availability and autoscaling are off.
- Control plane restricted to one approved IP. Terraform skips kubeconfig retrieval.

Review this plan before approving **hcp-apply**. Apply must start before **${deadline} UTC**.
`
}

// A fresh runner must see the same settings, key and exact state and lock versions.
function fingerprint(config, snapshot) {
  return digest(JSON.stringify({ config, snapshot }))
}

function current(context, snapshot) {
  return snapshot.state === context.state
}

async function apply(tools, context, binding) {
  progress('Checking the saved plan and settings')
  const saved = openPlan(tools.store, context, binding)
  tools.write(saved.plan)
  verifyPlan(tools, context)
  progress('Checking the team and inventory')
  await tools.inventory('apply')
  progress('Checking main, CI, state and expiry')
  tools.tip()
  assert.ok(current(context, tools.snapshot()))
  assert.ok(Date.now() < saved.expires)
  progress('Applying the saved plan with locking')
  invoke(tools, ['apply', '-input=false', '-lock=true', '-lock-timeout=0s', planFile])
  progress('Checking state, lock release and stale plan rejection')
  const after = tools.snapshot()
  // Run the same stale-plan guard against the live result, without a second apply.
  assert.ok(!current(context, after))
  assert.ok(after.released && after.locks.length === 1)
  return 'applied=' + fingerprint(context, after)
}

export async function deploy(mode, env, toolsFor = deployTools) {
  progress('Checking dispatch, settings and plan storage')
  checkRun(env, mode)
  assert.match(env.AWS_SSE_CUSTOMER_KEY, /^[a-zA-Z0-9+/]{43}=$/)
  const config = {
    run: env.GITHUB_RUN_ID,
    sha: env.GITHUB_SHA,
    bucket: env.STATE_BUCKET,
    plans: env.PLAN_BUCKET,
    cluster: settings(env),
    state: 'empty',
    // On first use there's no prior ciphertext to detect mismatched keys.
    keyHash: digest(Buffer.from(env.AWS_SSE_CUSTOMER_KEY, 'base64')),
  }
  const tools = toolsFor(config)
  progress('Checking main, CI and state history')
  tools.tip()
  const before = tools.snapshot()
  if (mode === 'recheck') {
    assert.notEqual(before.state, 'empty')
    assert.equal(fingerprint(config, before), env.APPLIED)
  } else {
    assert.ok(current(config, before))
  }
  if (mode !== 'apply') {
    progress('Checking the team and inventory')
    await tools.inventory(mode)
  }
  progress('Initializing the backend and locked provider')
  invoke(tools, [
    'init',
    '-input=false',
    '-backend-config=state.s3.tfbackend',
    '-lockfile=readonly',
  ])
  if (mode === 'apply') return apply(tools, config, env.PLAN_BINDING)

  // The planner has no state write access. Serialized jobs and version checks
  // bracket this read. Only the approved apply may acquire the actual lock.
  progress('Checking the plan and unchanged state')
  invoke(
    tools,
    ['plan', '-input=false', '-lock=false', '-detailed-exitcode', '-out=' + planFile],
    mode === 'plan' ? 2 : 0,
  )
  assert.deepEqual(tools.snapshot(), before)
  if (mode === 'recheck') return
  progress('Verifying the two planned creations')
  verifyPlan(tools, config)
  progress('Saving the private plan')
  const saved = savePlan(tools.store, config, tools.read())
  tools.summary(summary(saved.expires))
  return 'binding=' + saved.binding
}

if (import.meta.main) {
  try {
    process.umask(0o077)
    const output = await deploy(process.argv[2], process.env)
    if (output) appendFileSync(process.env.GITHUB_OUTPUT, output + '\n')
  } catch {
    console.error(
      'Deployment stopped. Check approvals, inventory, billing, state and lock privately before retrying.',
    )
    process.exitCode = 1
  }
}
