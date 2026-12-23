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
  const commands = checks.map((step) => step.run)
  assert.deepEqual(commands, [
    'terraform fmt -check',
    'terraform init -backend=false -input=false -lockfile=readonly',
    'terraform validate -no-color',
  ])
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

test('privileged paths require a manual reviewed main revision and protected environments', () => {
  const environments = {
    'pages.yml': { build: undefined, deploy: 'github-pages' },
    'catalogue.yml': { publish: 'catalogue-release' },
    'infrastructure.yml': { plan: 'hcp-plan', apply: 'hcp-apply' },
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
      assert.ok(job.steps.some((step) => step.run?.includes('/git/ref/heads/main')))
    }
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
