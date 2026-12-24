import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { parse } from 'yaml'

const directory = new URL('../.github/workflows/', import.meta.url)
const source = (name) => readFileSync(new URL(name, directory), 'utf8')

test('the jobs that check untrusted code have read-only access', () => {
  const { on, permissions, jobs } = parse(source('check.yml'))
  assert.deepEqual(on, ['push', 'pull_request', 'workflow_dispatch'])
  assert.deepEqual(permissions, { contents: 'read' })
  for (const [name, job] of Object.entries(jobs)) {
    if (name === 'publish') continue
    assert.equal(job.permissions, undefined)
    assert.equal(job.environment, undefined)
    assert.doesNotMatch(JSON.stringify(job), /secrets[.]|upload-|github[.]token/)
  }
  assert.equal(jobs.validate.defaults.run['working-directory'], 'hosting/terraform')
  const checks = jobs.validate.steps.filter((step) => step.run)
  const commands = checks.map((step) => step.run)
  assert.deepEqual(commands, [
    'terraform fmt -check',
    'terraform init -backend=false -input=false -lockfile=readonly',
    'terraform validate -no-color',
  ])
})

test('only a protected main push can publish after both checks succeed', () => {
  const { jobs } = parse(source('check.yml'))
  const { publish } = jobs
  assert.deepEqual(publish.permissions, { contents: 'read', packages: 'write' })
  assert.equal(publish.environment, undefined)
  assert.doesNotMatch(JSON.stringify(publish), /secrets[.]/)
  assert.deepEqual(new Set(publish.needs), new Set(['check', 'validate']))
  for (const name of publish.needs) {
    assert.ok(jobs[name])
    assert.ok(!jobs[name]['continue-on-error'])
    assert.ok(jobs[name].steps.every((step) => !step['continue-on-error']))
  }
  // GitHub implicitly requires success() for this conjunction of ordinary predicates.
  assert.deepEqual(
    new Set(publish.if.split(/\s+&&\s+/)),
    new Set([
      "github.event_name == 'push'",
      '!github.event.deleted',
      "github.repository == 'jedster1111/decentralised-music-data'",
      "github.ref == 'refs/heads/main'",
      'github.ref_protected',
    ]),
  )
  assert.deepEqual(new Set(publish.strategy.matrix.app), new Set(['player', 'artist', 'catalogue']))
  assert.equal(publish.strategy['fail-fast'], false)
  assert.equal(publish.concurrency.queue, 'max')
  assert.match(publish.concurrency.group, /\$\{\{ matrix\.app \}\}/)
  assert.ok(!publish.concurrency['cancel-in-progress'])
})

test('the provider lock records both archive and directory hashes', () => {
  const lock = readFileSync(new URL('./terraform/.terraform.lock.hcl', import.meta.url), 'utf8')
  assert.match(lock, /"zh:[a-f0-9]{64}"/)
  assert.match(lock, /"h1:[A-Za-z0-9+/]{43}="/)
})

test('the cluster module keeps encrypted, locked state in London', () => {
  const module = readFileSync(new URL('./terraform/main.tf', import.meta.url), 'utf8')
  assert.match(module, /^\s+backend "s3" \{/m)
  assert.match(module, /^\s+endpoints += \{ s3 = "https:\/\/lon1\.digitaloceanspaces\.com" \}$/m)
  assert.match(module, /^\s+key += "cluster\.tfstate"$/m)
  assert.match(module, /^\s+encrypt += true$/m)
  assert.match(module, /^\s+use_lockfile += true$/m)
})

test('both workflows pin actions and only Check can publish packages', () => {
  const workflows = readdirSync(directory).sort()
  assert.deepEqual(workflows, ['check.yml', 'infrastructure.yml'])
  for (const name of workflows) {
    const { jobs } = parse(source(name))
    for (const job of Object.values(jobs)) {
      if (name !== 'check.yml') assert.notEqual(job.permissions?.packages, 'write')
      for (const step of job.steps) {
        if (step.uses) assert.match(step.uses, /@[0-9a-f]{40}$/)
      }
    }
  }
})

test('infrastructure requires a manual main revision and protected environments', () => {
  const { on, jobs } = parse(source('infrastructure.yml'))
  const environments = { plan: 'hcp-plan', apply: 'hcp-apply' }
  assert.deepEqual(Object.keys(on), ['workflow_dispatch'])
  assert.deepEqual(Object.keys(jobs), Object.keys(environments))
  for (const [id, job] of Object.entries(jobs)) {
    assert.equal(job.environment?.name ?? job.environment, environments[id])
    assert.match(
      job.if,
      /github.ref == 'refs\/heads\/main' && github.sha == inputs.revision && github.run_attempt == 1/,
    )
    assert.ok(job.steps.some((step) => step.run?.includes('/git/ref/heads/main')))
  }
})

test('review a private Terraform plan and apply the same bytes under lock', () => {
  const file = source('infrastructure.yml')
  const { jobs, concurrency, defaults } = parse(file)
  assert.deepEqual(concurrency, { group: 'music-data', 'cancel-in-progress': false })
  assert.equal(defaults.run.shell, 'bash')
  for (const job of Object.values(jobs)) {
    assert.match(job.if, /github.ref_protected/)
    const init = job.steps.find((step) => step.run?.includes('terraform init'))
    assert.equal(init.env.AWS_SSE_CUSTOMER_KEY, '${{ secrets.SPACES_SSE_KEY }}')
  }
  assert.equal(jobs.apply.needs, 'plan')
  assert.equal(jobs.apply.env.PLAN_SHA256, '${{ needs.plan.outputs.sha256 }}')
  assert.match(file, /terraform plan -lock=false -out=cluster.tfplan/)
  assert.match(file, /--acl private/)
  const steps = jobs.apply.steps
  const access = steps.findIndex((step) => step.run?.includes('api.digitalocean.com'))
  assert.match(steps[access - 1].run, /sha256sum --check/)
  assert.deepEqual(steps[access].env, {
    DIGITALOCEAN_TOKEN: '${{ secrets.DIGITALOCEAN_TOKEN }}',
    DO_TEAM_ID: '${{ secrets.DO_TEAM_ID }}',
  })
  assert.match(steps[access + 1].run, /terraform apply -json cluster.tfplan/)
  assert.match(steps[access + 2].run, /terraform plan -detailed-exitcode/)
  assert.doesNotMatch(file, /: write|upload-artifact|terraform apply .*?-lock=false/)
})
