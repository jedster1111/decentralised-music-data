import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { execute } from './hcp.js'

function fixture(mode) {
  const applying = mode === 'apply'
  const dir = mkdtempSync(join(tmpdir(), 'hcp-'))
  const env = {
    HCP_TOKEN: 'fixture',
    HCP_WORKSPACE_ID: 'ws-A',
    PLAN_WORKSPACE: 'ws-A',
    GITHUB_RUN_ID: '123',
    GITHUB_SHA: 'a'.repeat(40),
    RUN: 'run-A',
    CONFIGURATION: 'cv-A',
    GITHUB_STEP_SUMMARY: join(dir, 'summary'),
    GITHUB_OUTPUT: join(dir, 'outputs'),
  }
  const workspace = {
    'execution-mode': 'remote',
    'terraform-version': '1.17.3',
    'auto-apply': false,
    'global-remote-state': false,
    locked: false,
    permissions: { 'can-update': false, 'can-queue-run': true, 'can-queue-apply': applying },
  }
  const attributes = {
    actions: { 'is-confirmable': true },
    permissions: { 'can-apply': applying },
    'created-at': new Date().toISOString(),
    'save-plan': true,
    'auto-apply': false,
    'is-destroy': false,
    'plan-only': false,
    'has-changes': true,
    status: 'planned_and_saved',
    message:
      'music ' + env.GITHUB_SHA + ' Actions 123 ' + (mode === 'recheck' ? 'recheck' : 'plan'),
  }
  const relationships = {
    workspace: { data: { id: 'ws-A' } },
    'configuration-version': { data: { id: 'cv-A' } },
    plan: { data: { id: 'plan-A' } },
  }
  const plan = {
    status: 'finished',
    'resource-additions': 2,
    'resource-changes': 0,
    'resource-destructions': 0,
  }
  const response = (data) => Response.json({ data })
  const writes = []
  const request = async (url, options) => {
    assert.equal(options.redirect, 'error')
    if (options.method !== 'GET') writes.push(new URL(url).pathname)
    if (options.method === 'PUT') {
      assert.equal(options.headers.Authorization, undefined)
      const files = execFileSync('tar', ['-tzf', '-'], { input: options.body, encoding: 'utf8' })
      assert.deepEqual(files.trim().split(/\r?\n/), ['main.tf', '.terraform.lock.hcl'])
      return new Response()
    }
    assert.equal(new URL(url).origin, 'https://app.terraform.io')
    assert.equal(options.headers.Authorization, 'Bearer fixture')
    switch (new URL(url).pathname) {
      case '/api/v2/workspaces/ws-A':
        return response({ id: 'ws-A', attributes: workspace })
      case '/api/v2/workspaces/ws-A/configuration-versions':
        assert.deepEqual(JSON.parse(options.body).data.attributes, {
          provisional: true,
          'auto-queue-runs': false,
        })
        return response({
          id: 'cv-A',
          attributes: { 'upload-url': 'https://archivist.terraform.io/upload' },
        })
      case '/api/v2/configuration-versions/cv-A':
        return response({ attributes: { provisional: true, status: 'uploaded' } })
      case '/api/v2/runs':
        assert.equal(JSON.parse(options.body).data.attributes['save-plan'], true)
        return response({ id: 'run-A' })
      case '/api/v2/runs/run-A':
        return response({ id: 'run-A', attributes, relationships })
      case '/api/v2/plans/plan-A':
        return response({ attributes: plan })
      case '/api/v2/runs/run-A/actions/apply':
        attributes.status = 'applied'
        return new Response()
      default:
        assert.fail()
    }
  }
  return {
    env,
    workspace,
    attributes,
    relationships,
    plan,
    writes,
    run: () => execute(mode, env, request),
  }
}

test('plan uploads only locked configuration, emits identifiers and counts, never applies', async () => {
  const { env, run, writes, plan } = fixture('plan')
  plan.private = 'secret'
  await run()
  assert.deepEqual(writes, [
    '/api/v2/workspaces/ws-A/configuration-versions',
    '/upload',
    '/api/v2/runs',
  ])
  assert.equal(
    readFileSync(env.GITHUB_OUTPUT, 'utf8'),
    'workspace=ws-A\nconfiguration=cv-A\nrun=run-A\n',
  )
  assert.equal(
    readFileSync(env.GITHUB_STEP_SUMMARY, 'utf8'),
    'ws-A · ' + env.GITHUB_SHA + ' · run-A · cv-A · 2 additions, 0 changes, no removals\n',
  )
})

test('only confirms the immutable saved run', async () => {
  const { run, writes } = fixture('apply')
  await run()
  assert.deepEqual(writes, ['/api/v2/runs/run-A/actions/apply'])
})

test('new runner must find no changes', async () => {
  await assert.rejects(fixture('recheck').run())
  const { attributes, run } = fixture('recheck')
  attributes.status = 'planned_and_finished'
  attributes['has-changes'] = false
  await run()
})

test('unsafe settings and role overlap block plan before upload', async () => {
  for (const settings of [
    { 'auto-apply': true },
    { 'vcs-repo': {} },
    { 'global-remote-state': true },
    { locked: true },
    { 'execution-mode': 'local' },
    { 'terraform-version': 'latest' },
  ]) {
    const { workspace, run, writes } = fixture('plan')
    Object.assign(workspace, settings)
    await assert.rejects(run())
    assert.deepEqual(writes, [])
  }
  const { workspace, run, writes } = fixture('plan')
  workspace.permissions['can-queue-apply'] = true
  await assert.rejects(run())
  assert.deepEqual(writes, [])
})

test('no apply on stale, unexpected or mismatched reviews', async () => {
  for (const change of [
    ({ env }) => (env.GITHUB_SHA = 'b'.repeat(40)),
    ({ env }) => (env.GITHUB_RUN_ID = '999'),
    ({ env }) => (env.PLAN_WORKSPACE = 'ws-B'),
    ({ env }) => (env.RUN = 'run-B'),
    ({ env }) => (env.CONFIGURATION = 'cv-B'),
    ({ relationships }) => (relationships.workspace.data.id = 'ws-B'),
    ({ attributes }) => (attributes['created-at'] = '2000-01-01'),
    ({ attributes }) => (attributes.actions['is-confirmable'] = false),
    ({ attributes }) => (attributes.permissions['can-apply'] = false),
    ({ attributes }) => (attributes['save-plan'] = false),
    ({ attributes }) => (attributes.status = 'discarded'),
    ({ attributes }) => (attributes.status = 'planned'),
    ({ attributes }) => (attributes.status = 'unknown'),
    ({ plan }) => (plan['resource-destructions'] = 1),
  ]) {
    const context = fixture('apply')
    change(context)
    await assert.rejects(context.run())
    assert.deepEqual(context.writes, [])
  }
})
