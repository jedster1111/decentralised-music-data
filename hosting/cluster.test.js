import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkInventory, checkPlan, settings } from './cluster.js'
import { planFixture } from './fixtures/plan.js'

const expected = { team: 'a'.repeat(40), operator: '1.1.1.1', version: '1.36.2-do.0' }

test('bind the exact team, public operator address and full 1.36 slug', () => {
  const env = {
    DO_TEAM_ID: expected.team,
    OPERATOR_IPV4: expected.operator,
    KUBERNETES_VERSION: expected.version,
  }
  assert.deepEqual(settings(env), expected)
  assert.throws(() => settings({ ...env, DO_TEAM_ID: '' }))
  for (const address of ['10.0.0.1', '::1', '1.1.1.1/32', '01.1.1.1', '192.0.2.1', '1.1.1.1\n']) {
    assert.throws(() => settings({ ...env, OPERATOR_IPV4: address }))
  }
  for (const version of ['latest', '1.36', '1.35.1-do.1', '1.36.0-do.0 ']) {
    assert.throws(() => settings({ ...env, KUBERNETES_VERSION: version }))
  }
})

test('only an approved pair of linked creates can proceed', () => {
  const plan = planFixture()
  checkPlan(plan, expected)
  for (const change of [
    (p) => (p.complete = false),
    (p) => p.resource_changes.push({}),
    (p) => (p.action_invocations = [{}]),
    (p) => (p.configuration.root_module.resources[0].provisioners = [{}]),
    (p) => (p.configuration.root_module.resources[1].expressions.vpc_uuid.references = []),
    (p) => (p.resource_changes[0].change.after.name = 'other'),
    (p) => (p.resource_changes[1].change.after.name = 'other'),
    (p) => (p.resource_changes[0].change.after.ip_range = '10.0.0.0/16'),
    (p) => (p.resource_changes[0].change.actions = ['delete', 'create']),
    (p) => (p.resource_changes[1].change.actions = ['update']),
    (p) => (p.resource_changes[1].change.after.vpc_uuid = 'existing'),
    (p) => (p.resource_changes[1].provider_name = 'other'),
  ]) {
    const altered = planFixture()
    change(altered)
    assert.throws(() => checkPlan(altered, expected))
  }
})

test('both cost and access limits must be known and match the module', () => {
  const pool = planFixture().resource_changes[1].change.after.node_pool[0]
  for (const change of [
    { region: 'nyc1' },
    { version: '1.36.3-do.0' },
    { ha: true },
    { ha: undefined },
    { auto_upgrade: true },
    { skip_kube_config: false },
    { registry_integration: true },
    { node_pool: [pool, pool] },
    { node_pool: [{ ...pool, size: 's-2vcpu-2gb' }] },
    { node_pool: [{ ...pool, auto_scale: true }] },
    { node_pool: [{ ...pool, node_count: 2 }] },
    { control_plane_firewall: [{ enabled: false, allowed_addresses: ['1.1.1.1/32'] }] },
    { control_plane_firewall: [{ enabled: true, allowed_addresses: ['1.1.1.1/32', '0.0.0.0/0'] }] },
  ]) {
    const altered = planFixture()
    Object.assign(altered.resource_changes[1].change.after, change)
    assert.throws(() => checkPlan(altered, expected))
  }
})

const regionalDefault = { region: 'lon1', default: true, name: 'default', ip_range: '10.0.0.0/20' }
const vpc = {
  id: 'new',
  name: 'music-data',
  region: 'lon1',
  default: false,
  ip_range: '10.210.0.0/20',
}
const cluster = {
  name: vpc.name,
  region: vpc.region,
  vpc_uuid: vpc.id,
  status: { state: 'running' },
  version: expected.version,
  ha: false,
  auto_upgrade: false,
  surge_upgrade: false,
  cluster_subnet: '10.211.0.0/16',
  service_subnet: '10.212.0.0/19',
  control_plane_firewall: { enabled: true, allowed_addresses: ['1.1.1.1/32'] },
  maintenance_policy: { day: 'sunday', start_time: '03:00', duration: '4h0m0s' },
  node_pools: [{ name: 'music', size: 's-1vcpu-2gb', count: 1, auto_scale: false }],
}

function inventory(mode, { vpcs = [regionalDefault], clusters = [], ...responses } = {}) {
  const data = {
    account: { account: { team: { uuid: expected.team }, status: 'active' } },
    'vpcs?per_page=200': { vpcs, meta: { total: vpcs.length } },
    'kubernetes/clusters?per_page=200': {
      kubernetes_clusters: clusters,
      meta: { total: clusters.length },
    },
    'kubernetes/options': {
      options: {
        regions: [{ slug: 'lon1' }],
        sizes: [{ slug: 's-1vcpu-2gb' }],
        versions: [{ slug: expected.version }],
      },
    },
    ...responses,
  }
  return checkInventory('dummy', expected, mode, async (url, options) => {
    assert.ok(url.startsWith('https://api.digitalocean.com/v2/'))
    assert.equal(options.headers.Authorization, 'Bearer dummy')
    assert.equal(options.redirect, 'error')
    const payload = data[url.split('/v2/')[1]]
    return Response.json(payload ?? {}, { status: payload ? 200 : 403 })
  })
}

test('both preflights require the correct team, complete lists, a regional default and availability', async () => {
  await inventory('plan')
  await inventory('apply')
  for (const data of [
    { account: null },
    { account: { account: { status: 'active', uuid: expected.team, team: { uuid: 'wrong' } } } },
    { 'vpcs?per_page=200': { vpcs: [regionalDefault], meta: { total: 2 } } },
    { 'kubernetes/clusters?per_page=200': { kubernetes_clusters: [] } },
    { 'kubernetes/options': { options: { regions: [] } } },
    { vpcs: [{ ...regionalDefault, region: 'fra1' }] },
    { vpcs: [regionalDefault, vpc] },
    { clusters: [cluster] },
  ]) {
    await assert.rejects(inventory('apply', data))
  }
})

test('reject overlaps in either direction for all three networks', async () => {
  for (const ip_range of ['10.210.4.0/24', '10.211.0.0/16', '10.212.0.0/15', '10.0.0.0/8']) {
    await assert.rejects(inventory('plan', { vpcs: [{ ...regionalDefault, ip_range }] }))
  }
  await assert.rejects(inventory('apply', { clusters: [{ ...cluster, name: 'other' }] }))
  await inventory('apply', { vpcs: [{ ...regionalDefault, ip_range: '10.210.16.0/20' }] })
})

test('recheck verifies the real cluster shape and dedicated non-default VPC', async () => {
  const vpcs = [regionalDefault, vpc]
  await inventory('recheck', { vpcs, clusters: [cluster] })
  await assert.rejects(inventory('recheck'))
  for (const change of [{ ha: true }, { vpc_uuid: 'old' }, { node_pools: [] }]) {
    await assert.rejects(inventory('recheck', { vpcs, clusters: [{ ...cluster, ...change }] }))
  }
  await assert.rejects(
    inventory('recheck', { vpcs: [{ ...vpc, default: true }], clusters: [cluster] }),
  )
})
