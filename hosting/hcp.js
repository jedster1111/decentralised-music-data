// Only called from protected Actions jobs. Never print bodies, URLs or exception details.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const api = 'https://app.terraform.io/api/v2'
const timeout = () => AbortSignal.timeout(30000)
const id = (value, pattern) => {
  assert.match(value, pattern)
  return value
}

function client(token, request) {
  assert.ok(token)
  return async (path, data) => {
    const response = await request(api + path, {
      method: data ? 'POST' : 'GET',
      redirect: 'error',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/vnd.api+json' },
      body: JSON.stringify(data),
      signal: timeout(),
    })
    assert.ok(response.ok)
    if (!path.endsWith('/actions/apply')) return (await response.json()).data
  }
}

function checkWorkspace(workspace, applying) {
  const settings = workspace.attributes
  assert.equal(settings['execution-mode'], 'remote')
  assert.equal(settings['terraform-version'], '1.17.3')
  assert.equal(settings['auto-apply'], false)
  assert.equal(settings['global-remote-state'], false)
  assert.equal(settings.locked, false)
  assert.ok(!settings['vcs-repo'] && !settings['working-directory'])
  const permissions = settings.permissions
  assert.equal(permissions['can-update'], false)
  assert.equal(permissions['can-queue-run'], true)
  assert.equal(permissions['can-queue-apply'], applying)
}

async function upload(call, request, workspace) {
  const version = await call('/workspaces/' + workspace + '/configuration-versions', {
    data: {
      type: 'configuration-versions',
      attributes: { 'auto-queue-runs': false, provisional: true },
    },
  })
  const configuration = id(version.id, /^cv-[A-Za-z0-9]+$/)
  const url = new URL(version.attributes['upload-url'])
  assert.equal(url.origin, 'https://archivist.terraform.io')
  const archive = execFileSync('tar', [
    '-czf',
    '-',
    '-C',
    'hosting/terraform',
    'main.tf',
    '.terraform.lock.hcl',
  ])
  const result = await request(url, {
    method: 'PUT',
    body: archive,
    headers: { 'Content-Type': 'application/octet-stream' },
    redirect: 'error',
    signal: timeout(),
  })
  assert.ok(result.ok)
  await poll(async () => {
    const { attributes } = await call('/configuration-versions/' + configuration)
    assert.equal(attributes.provisional, true)
    assert.ok(['pending', 'uploaded'].includes(attributes.status))
    return attributes.status === 'uploaded'
  })
  return configuration
}

async function poll(check) {
  for (let attempt = 0; attempt < 300; attempt++) {
    const result = await check()
    if (result) return result
    await sleep(10000)
  }
  throw new Error('Timed out')
}

const failed = [
  'discarded',
  'canceled',
  'force_canceled',
  'errored',
  'policy_override',
  'policy_soft_failed',
]

async function review(call, binding, applying) {
  const { run, configuration, workspace, message } = binding
  const result = await call('/runs/' + run)
  assert.equal(result.id, run)
  assert.equal(result.relationships.workspace.data.id, workspace)
  assert.equal(result.relationships['configuration-version'].data.id, configuration)
  const a = result.attributes
  assert.equal(a.message, message)
  assert.equal(a['save-plan'], true)
  assert.equal(a['auto-apply'], false)
  assert.equal(a['is-destroy'], false)
  assert.equal(a['plan-only'], false)
  assert.ok(!failed.includes(a.status) && a.status !== 'applied')
  if (!applying && a.status === 'planned_and_finished') {
    assert.equal(a['has-changes'], false)
    return { changed: false }
  }
  if (!applying && a.status !== 'planned_and_saved') return
  assert.equal(a.status, 'planned_and_saved')
  assert.equal(a.actions['is-confirmable'], true)
  assert.equal(a.permissions['can-apply'], applying)
  assert.equal(a['has-changes'], true)
  const age = Date.now() - Date.parse(a['created-at'])
  assert.ok(age >= -60000 && age < 60 * 60 * 1000)
  const plan = id(result.relationships.plan.data.id, /^plan-[A-Za-z0-9]+$/)
  const { attributes } = await call('/plans/' + plan)
  assert.equal(attributes.status, 'finished')
  assert.equal(attributes['resource-destructions'], 0)
  const counts = [attributes['resource-additions'], attributes['resource-changes']]
  assert.ok(counts.every((n) => Number.isSafeInteger(n) && n >= 0))
  return {
    changed: true,
    summary: counts[0] + ' additions, ' + counts[1] + ' changes, no removals',
  }
}

async function apply(call, binding) {
  await review(call, binding, true)
  const path = '/runs/' + binding.run
  await call(path + '/actions/apply', { comment: binding.message })
  await poll(async () => {
    const { attributes } = await call(path)
    assert.ok(!failed.includes(attributes.status))
    return attributes.status === 'applied'
  })
}

export async function execute(mode, env, request = fetch) {
  assert.ok(['plan', 'apply', 'recheck'].includes(mode))
  const workspace = id(env.HCP_WORKSPACE_ID, /^ws-[A-Za-z0-9]+$/)
  const sha = id(env.GITHUB_SHA, /^[a-f0-9]{40}$/)
  const message =
    'music ' +
    sha +
    ' Actions ' +
    id(env.GITHUB_RUN_ID, /^[0-9]+$/) +
    ' ' +
    (mode === 'recheck' ? 'recheck' : 'plan')
  const call = client(env.HCP_TOKEN, request)
  const target = await call('/workspaces/' + workspace)
  assert.equal(target.id, workspace)
  checkWorkspace(target, mode === 'apply')

  if (mode === 'apply') {
    assert.equal(env.PLAN_WORKSPACE, workspace)
    const run = id(env.RUN, /^run-[A-Za-z0-9]+$/)
    const configuration = id(env.CONFIGURATION, /^cv-[A-Za-z0-9]+$/)
    return apply(call, { run, configuration, workspace, message })
  }

  const configuration = await upload(call, request, workspace)
  const created = await call('/runs', {
    data: {
      type: 'runs',
      attributes: { message, 'auto-apply': false, 'save-plan': true },
      relationships: {
        workspace: { data: { type: 'workspaces', id: workspace } },
        'configuration-version': { data: { type: 'configuration-versions', id: configuration } },
      },
    },
  })
  const run = id(created.id, /^run-[A-Za-z0-9]+$/)
  const result = await poll(() => review(call, { run, configuration, workspace, message }, false))
  const summary = [workspace, sha, run, configuration, result.summary ?? 'No changes'].join(' · ')
  appendFileSync(env.GITHUB_STEP_SUMMARY, summary + '\n')
  if (!result.changed) return
  assert.equal(mode, 'plan')
  appendFileSync(
    env.GITHUB_OUTPUT,
    'workspace=' + workspace + '\nconfiguration=' + configuration + '\nrun=' + run + '\n',
  )
}

if (import.meta.main) {
  try {
    await execute(process.argv[2], process.env)
  } catch {
    console.error(
      'Infrastructure check failed. Inspect workspace settings, permissions and run status privately in HCP before retrying.',
    )
    process.exitCode = 1
  }
}
