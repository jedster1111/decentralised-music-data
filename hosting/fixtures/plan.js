function create(address, after, after_unknown) {
  return {
    address,
    mode: 'managed',
    provider_name: 'registry.terraform.io/digitalocean/digitalocean',
    change: { actions: ['create'], before: null, after, after_unknown },
  }
}

// Synthetic subset of terraform show -json for hosting/terraform/main.tf.
export function planFixture() {
  const vpc = 'digitalocean_vpc.music_data'
  const cluster = 'digitalocean_kubernetes_cluster.music_data'
  const expressions = { vpc_uuid: { references: [vpc + '.id', vpc] } }
  return {
    terraform_version: '1.17.3',
    applyable: true,
    complete: true,
    errored: false,
    configuration: {
      root_module: { resources: [{ address: vpc }, { address: cluster, expressions }] },
    },
    resource_changes: [
      create(vpc, { name: 'music-data', region: 'lon1', ip_range: '10.210.0.0/20' }, { id: true }),
      create(
        cluster,
        {
          name: 'music-data',
          region: 'lon1',
          cluster_subnet: '10.211.0.0/16',
          service_subnet: '10.212.0.0/19',
          version: '1.36.2-do.0',
          ha: false,
          auto_upgrade: false,
          surge_upgrade: false,
          skip_kube_config: true,
          registry_integration: false,
          isolated_workers: false,
          control_plane_firewall: [{ enabled: true, allowed_addresses: ['1.1.1.1/32'] }],
          maintenance_policy: [{ day: 'sunday', start_time: '03:00' }],
          node_pool: [{ name: 'music', size: 's-1vcpu-2gb', node_count: 1, auto_scale: false }],
        },
        { vpc_uuid: true, id: true },
      ),
    ],
  }
}
