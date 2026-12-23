import assert from 'node:assert/strict'
import { BlockList, isIPv4 } from 'node:net'
import { publicIPv4 } from '../scripts/tapProxy.js'

const name = 'music-data'
const region = 'lon1'
const size = 's-1vcpu-2gb'
const ipRange = '10.210.0.0/20'
const pods = '10.211.0.0/16'
const services = '10.212.0.0/19'
const vpcAddress = 'digitalocean_vpc.music_data'
const clusterAddress = 'digitalocean_kubernetes_cluster.music_data'

export function settings({
  DO_TEAM_ID: team,
  OPERATOR_IPV4: operator,
  KUBERNETES_VERSION: version,
}) {
  assert.match(team, /^[a-zA-Z0-9-]{1,64}$/)
  assert.ok(publicIPv4(operator))
  assert.match(version, /^1\.36\.\d+-do\.\d+$/)
  return { team, operator, version }
}

function only(items) {
  assert.ok(Array.isArray(items) && items.length === 1)
  return items[0]
}

function checkCluster(cluster, { version, operator }, firewall, pool, maintenance) {
  assert.partialDeepStrictEqual(cluster, {
    name,
    region,
    version,
    ha: false,
    auto_upgrade: false,
    surge_upgrade: false,
    cluster_subnet: pods,
    service_subnet: services,
  })
  assert.equal(firewall.enabled, true)
  assert.deepEqual(firewall.allowed_addresses, [operator + '/32'])
  assert.partialDeepStrictEqual(pool, { name: 'music', size, auto_scale: false })
  assert.partialDeepStrictEqual(maintenance, { day: 'sunday', start_time: '03:00' })
}

function creation(changes, address) {
  const resource = changes.find((item) => item.address === address)
  assert.equal(resource.mode, 'managed')
  assert.equal(resource.provider_name, 'registry.terraform.io/digitalocean/digitalocean')
  assert.deepEqual(resource.change.actions, ['create'])
  assert.ok(resource.change.before == null)
  assert.equal(resource.change.importing, undefined)
  return resource.change
}

export function checkPlan(plan, expected) {
  assert.partialDeepStrictEqual(plan, {
    terraform_version: '1.17.3',
    applyable: true,
    complete: true,
    errored: false,
  })
  assert.deepEqual(plan.action_invocations ?? [], [])
  assert.equal(plan.resource_changes.length, 2)
  const vpc = creation(plan.resource_changes, vpcAddress)
  assert.partialDeepStrictEqual(vpc.after, { name, region, ip_range: ipRange })
  const { after, after_unknown } = creation(plan.resource_changes, clusterAddress)
  // The new VPC has no ID yet. Check the expression in the saved configuration.
  const resources = plan.configuration.root_module.resources
  assert.equal(resources.length, 2)
  for (const resource of resources) assert.deepEqual(resource.provisioners ?? [], [])
  const cluster = resources.find((item) => item.address === clusterAddress)
  assert.deepEqual(cluster.expressions.vpc_uuid.references, [vpcAddress + '.id', vpcAddress])
  assert.equal(after_unknown.vpc_uuid, true)
  assert.equal(after.vpc_uuid, undefined)
  assert.equal(after.skip_kube_config, true)
  assert.equal(after.registry_integration, false)
  assert.equal(after.isolated_workers, false)
  const pool = only(after.node_pool)
  assert.equal(pool.node_count, 1)
  checkCluster(
    after,
    expected,
    only(after.control_plane_firewall),
    pool,
    only(after.maintenance_policy),
  )
}

// Two IPv4 networks intersect if either one contains the other's first address.
function network(cidr) {
  const parts = cidr.split('/')
  const [address, prefix] = parts
  assert.ok(parts.length === 2 && isIPv4(address) && /^\d{1,2}$/.test(prefix))
  const range = new BlockList()
  range.addSubnet(address, Number(prefix))
  return { address, range }
}

const reserved = [ipRange, pods, services].map(network)

function checkAvailable(cidr) {
  const { address, range } = network(cidr)
  for (const subnet of reserved) {
    assert.ok(!range.check(subnet.address) && !subnet.range.check(address))
  }
}

function checkCreated(vpcs, clusters, expected) {
  const vpc = only(vpcs.filter((item) => item.name === name))
  assert.partialDeepStrictEqual(vpc, { region, ip_range: ipRange, default: false })
  assert.ok(vpc.id)
  const cluster = only(clusters.filter((item) => item.name === name))
  assert.equal(cluster.vpc_uuid, vpc.id)
  assert.equal(cluster.status.state, 'running')
  const pool = only(cluster.node_pools)
  assert.equal(pool.count, 1)
  checkCluster(cluster, expected, cluster.control_plane_firewall, pool, cluster.maintenance_policy)
}

function completeList(page, key) {
  const items = page[key]
  assert.ok(Array.isArray(items))
  assert.equal(page.meta.total, items.length)
  assert.ok(!page.links?.pages?.next)
  for (const item of items) assert.ok(typeof item.name === 'string' && item.name)
  return items
}

export async function checkInventory(token, expected, mode, request = fetch) {
  assert.ok(token && ['plan', 'apply', 'recheck'].includes(mode))
  async function get(path) {
    const response = await request('https://api.digitalocean.com/v2/' + path, {
      headers: { Authorization: 'Bearer ' + token },
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    })
    assert.equal(response.status, 200)
    return response.json()
  }

  const { account } = await get('account')
  assert.equal(account.status, 'active')
  assert.equal(account.team.uuid, expected.team)
  const vpcs = completeList(await get('vpcs?per_page=200'), 'vpcs')
  const clusters = completeList(
    await get('kubernetes/clusters?per_page=200'),
    'kubernetes_clusters',
  )
  // The first regional VPC becomes the default, which cannot be deleted.
  only(vpcs.filter((vpc) => vpc.region === region && vpc.default === true))
  if (mode === 'recheck') return checkCreated(vpcs, clusters, expected)

  for (const vpc of vpcs) {
    assert.notEqual(vpc.name, name)
    checkAvailable(vpc.ip_range)
  }
  for (const cluster of clusters) {
    assert.notEqual(cluster.name, name)
    checkAvailable(cluster.cluster_subnet)
    checkAvailable(cluster.service_subnet)
  }
  const { options } = await get('kubernetes/options')
  assert.ok(options.regions.some((item) => item.slug === region))
  assert.ok(options.sizes.some((item) => item.slug === size))
  assert.ok(options.versions.some((item) => item.slug === expected.version))
}
