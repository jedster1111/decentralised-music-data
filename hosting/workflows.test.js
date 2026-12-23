import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { parse } from 'yaml'

const directory = new URL('../.github/workflows/', import.meta.url)
const source = (name) => readFileSync(new URL(name, directory), 'utf8')

test('only Check receives untrusted code, with no environment, credentials or deployments', () => {
  const file = source('check.yml')
  const { on, permissions, jobs } = parse(file)
  assert.deepEqual(on, ['push', 'pull_request', 'workflow_dispatch'])
  assert.deepEqual(permissions, { contents: 'read' })
  assert.doesNotMatch(file, /secrets[.]|environment:|: write|upload-|deploy-pages|github[.]token/)
  assert.equal(jobs.validate.defaults.run['working-directory'], 'hosting/terraform')
  const checks = jobs.validate.steps.filter((step) => step.run)
  const commands = checks.slice(0, -1).map((step) => step.run)
  assert.deepEqual(commands, [
    'terraform fmt -check',
    'terraform init -backend=false -input=false -lockfile=readonly',
    'terraform validate -no-color',
  ])
  assert.equal(checks.at(-1)['working-directory'], 'hosting/marker')
  assert.deepEqual(checks.at(-1).run.trim().split('\n'), commands)
})

test('the provider lock records both archive and directory hashes', () => {
  const lock = readFileSync(new URL('./terraform/.terraform.lock.hcl', import.meta.url), 'utf8')
  assert.match(lock, /"zh:[a-f0-9]{64}"/)
  assert.match(lock, /"h1:[A-Za-z0-9+/]{43}="/)
})

test('privileged paths require a manual reviewed main revision and protected environments', () => {
  const environments = {
    'pages.yml': { build: undefined, deploy: 'github-pages' },
    'catalogue.yml': { publish: 'catalogue-release' },
    'infrastructure.yml': { plan: 'hcp-plan', apply: 'hcp-apply', recheck: 'hcp-plan' },
  }
  for (const name of readdirSync(directory)) {
    const { on, jobs } = parse(source(name))
    for (const job of Object.values(jobs)) {
      for (const step of job.steps) {
        if (step.uses) assert.match(step.uses, /@[0-9a-f]{40}$/)
      }
    }
    if (name === 'check.yml') continue
    assert.deepEqual(Object.keys(on), ['workflow_dispatch'])
    assert.deepEqual(Object.keys(jobs), Object.keys(environments[name]))
    for (const [id, job] of Object.entries(jobs)) {
      assert.equal(job.environment?.name ?? job.environment, environments[name][id])
      assert.match(
        job.if,
        /github.ref == 'refs\/heads\/main' && github.sha == inputs.revision && github.run_attempt == 1/,
      )
      if (name === 'infrastructure.yml') {
        assert.match(job.if, /github.ref_protected/)
        assert.equal(job.steps.at(-1).run, 'node hosting/marker.js ' + id)
        assert.equal('AGE_APPLY_IDENTITY' in job.steps.at(-1).env, id === 'apply')
      } else {
        assert.ok(job.steps.some((step) => step.run?.includes('/git/ref/heads/main')))
      }
    }
  }
  const { jobs, concurrency } = parse(source('infrastructure.yml'))
  assert.equal(concurrency['cancel-in-progress'], false)
  assert.equal(jobs.apply.needs, 'plan')
  assert.equal(jobs.recheck.needs, 'apply')
  assert.doesNotMatch(
    source('infrastructure.yml'),
    /DIGITALOCEAN_TOKEN|HCP_TOKEN|: write|upload-artifact|hosting\/terraform/,
  )
})
