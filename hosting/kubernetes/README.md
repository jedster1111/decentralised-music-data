# Keeping artist search up to date

[Catalogue](../../apps/catalogue/api.md) answers searches from an index on the Kubernetes cluster. Tap follows public records on the AT Protocol network through an outbound proxy. Both Tap and the proxy are private. The [public edge](edge/README.md) exposes just three Catalogue reads.

If a publisher’s edit is missing from search, **check the feed first**. Catalogue can keep answering requests while Tap is stopped. For app updates, follow the [release guide](../README.md#release-an-app). For the wider picture, see [Hosting and deployment](../../docs/hosting.md).

## Reconnect to the running demo

[Suspend Flux](../README.md#pause-or-recover) before changing a managed Deployment, scaling down Catalogue or replacing a pair. The [release renderer](deployment.js) selects the current pair by name. Update it only after checking both claim identities and the paired stores.

**Do not reapply the initial manifests to reconnect.** They set all three deployments to zero replicas. Leave both claims in place.

From the approved workstation, open two PowerShell terminals at the repository root. In each, point `KUBECONFIG` at the private, unexpired file for this cluster outside the checkout. Check the context and server against the London cluster before proceeding.

```powershell
$env:KUBECONFIG = (Resolve-Path -LiteralPath (Read-Host 'Private kubeconfig path') -ErrorAction Stop).Path
kubectl config current-context
kubectl config view --minify -o jsonpath='{.clusters[0].cluster.server}'
```

In the first terminal, check that Catalogue, Tap and the proxy are ready and both original storage claims for `music-data-01` are bound. Forward only Catalogue to loopback.

```powershell
kubectl -n music-data get deploy,pvc
kubectl -n music-data port-forward --address 127.0.0.1 service/catalogue 8787:8787
```

In the second terminal run `node hosting/kubernetes/watch.js` and keep it attended. The watcher checks whether Tap is progressing and whether Catalogue can receive updates. If it alerts or stops, [investigate the feed](../../docs/hosting/discovery.md#stop-recover-or-roll-back).

In a separate shell, check [health, readiness and feed](../../apps/catalogue/api.md#operator-checks) and [follow a release](../../apps/catalogue/api.md#follow-a-release) through the tunnel. Substitute `$base = 'http://127.0.0.1:8787'` for the public URL in the walkthrough. Ctrl+C ends the port-forward without stopping discovery.

## Check offline

Use Node 26.15.1, npm 12 and kubectl 1.36.1 (Kustomize 5.8.1) from the repository root.

```sh
npm --prefix hosting ci --ignore-scripts
node hosting/kubernetes/check.js
```

After installing dependencies the check needs no network or kubeconfig. It renders the installation resources with the recorded digest, checks the resulting objects, proxy decisions and alert thresholds, and writes no rollout file. The operator renderer rejects unset release fields.

## Render and review

Use the [private installation guide](../../docs/hosting/discovery.md) for a new installation or a rebuild. It covers the network inventory, storage, isolation tests and startup. [The original rollout](../../docs/working/work-packages/008c-private-cluster.md#private-rollout-and-handoff) records what we verified.

Tap remembers which changes it has delivered. Catalogue stores the corresponding index on a separate disk. **Keep the two disks together.** Mixing a fresh index with an old delivery position can skip records. For a missing disk or a gap in updates, follow the [recovery procedure](../../docs/hosting/discovery.md#stop-recover-or-roll-back).

### Verify Tap’s TLS roots

The cluster gives Tap a separate set of trusted certificates. When updating Node or Tap, [check the certificate bundle and live connections](../../docs/hosting/discovery.md#verify-taps-tls-roots).
