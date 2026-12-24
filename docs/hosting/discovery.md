# Install or recover private discovery

Use this procedure to set up Catalogue, Tap and their outbound proxy on the London cluster. For an existing installation, [check the feed](../../hosting/kubernetes/README.md#reconnect-to-the-running-demo) first. For a routine [Catalogue release](../../hosting/README.md#release-an-app), use the automatic workflow.

**The installation sets all three workloads to zero replicas.** Before changing a running installation, [suspend Flux](releases.md#pause-or-recover) for Catalogue. [Pause public access](../../hosting/kubernetes/edge/README.md#pause-public-access) before replacing the pair, running isolation probes or reverting to an older image. Keep builds and snapshots without [active publisher checks](../../apps/catalogue/api.md#requests) private. For missing data or uncertain pairing, start with [pair replacement](#replace-a-storage-pair).

[Check offline](../../hosting/kubernetes/README.md#check-offline) · [Prerequisites](#before-workload-changes) · [Render](#render-and-review) · [Isolation tests](#prove-isolation-with-tap-stopped) · [Start](#start-catalogue-and-tap) · [Recovery](#stop-recover-or-roll-back)

## Verify Tap’s TLS roots

The pinned Tap image includes a root affected by [GO-2026-6809](https://pkg.go.dev/vuln/GO-2026-6809). On the cluster the [renderer](../../hosting/kubernetes/render.js) builds a separate trust bundle from Node’s [bundled certificates](https://nodejs.org/api/tls.html#tlsrootcertificates). It excludes workstation settings and stops if any of the [three affected public keys](https://aws.amazon.com/security/security-bulletins/2026-150-aws/) is present. The official Tap image and local Compose setup are unchanged.

Check the rendered immutable `tap-roots-…` ConfigMap contains only `roots.pem` and the Tap deployment mounts it read-only at `/tap-roots`. Verify `SSL_CERT_FILE=/tap-roots/roots.pem` and `SSL_CERT_DIR=/tap-roots` together so [Go on Linux](https://pkg.go.dev/crypto/x509#SystemCertPool) uses this bundle exclusively. With Node 26.15.1, the file has 118 roots and SHA-256 `15783a17671365196e5e4ba6ddea3132df72538fef70be91bbd91f45c85c170f`. Recheck it when updating Node or Tap. Confirm actual pod settings and successful TLS connections to the relay and publisher during rollout.

## Before workload changes

1. Complete the [cluster creation and recheck](infrastructure.md), including the budget and spend alerts. Confirm public anonymous pulls of both selected linux/amd64 images by digest. Verify `source` matches the approved Catalogue release commit and `digest` its published registry manifest in [release.json](../../hosting/kubernetes/release.json). Review the operator revision separately, including [the proxy code](../../scripts/tapProxy.js) mounted from an immutable ConfigMap. Retain it and the previous known-good images.
2. Rescan both exact images, their history and layers, bundled dependencies, Tap’s Go symbols and OS packages. Check [DAG-JSON decoding](https://pkg.go.dev/vuln/GO-2026-5684), certificate handling and stalled TLS connections. Record fixes or reachability evidence for other material findings before discovery. Jed accepted the specific TLS stall only. Monitor upstream releases and repeat scans, isolation and the release lookup before replacing a digest.
3. Use an approved workstation, known operator public IPv4 and short-lived, private kubeconfig for this cluster only. Verify context, server, certificate, cluster identity, expiry and that anonymous access fails. Keep credentials out of evidence, Git and CI. Reserve namespace writes, labels, port-forward, logs and exec for trusted operators. Verify no other identities can create or change pods, impersonate a workload or add policies. When Flux is active, also verify that its [three app release identities](../../hosting/kubernetes/flux/apps.yaml) can each patch only their own Deployment. No RoleBindings, tokens or registry credentials are needed by these workloads.
4. Require IPv4, Linux amd64, private VPC/pod/Service ranges, managed CoreDNS pods labelled `k8s-app=kube-dns` in `kube-system`, supported CSI [ReadWriteOncePod](https://kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes), and [do-block-storage-retain](https://docs.digitalocean.com/products/kubernetes/how-to/add-volumes/). Check `kubectl get nodes -o wide`, `kubectl describe node`, `kubectl get storageclass do-block-storage-retain -o yaml` and system pod resources. Private workload requests total 320m CPU and 448 MiB memory, limits 1,300m and 800 MiB. Include system pods, probes, replay and temporary exec costs. Stop on insufficient room or unsupported features.
5. Verify Cilium policy support with `kubectl explain ciliumnetworkpolicy.spec.egressDeny` and check policy enforcement on the worker. [DOKS manages Cilium](https://docs.digitalocean.com/products/kubernetes/details/managed/). [Standard policies alone](https://kubernetes.io/docs/concepts/services-networking/network-policies/) cannot isolate the resident node. Require [host, remote-node and kube-apiserver](https://docs.cilium.io/en/stable/security/policy/layer3/) egress denial plus the tests below. Keep managed components untouched. The node and operators remain trusted, including kubelet probes and port-forward.
6. Set a log budget of at most five 10 MiB files per container and no external log sinks. Verify effective [kubelet rotation](https://kubernetes.io/docs/concepts/cluster-administration/logging/) and deletion after pod removal with the provider. Stop if unconfirmed. The 64 MiB ephemeral storage limit per container is an eviction safeguard. Tap suppresses stdout/stderr, the proxy emits no request log and Catalogue uses bounded reasons. Check current and previous logs privately for a harmless test marker, body, host, credentials or query leaks after failed probes and reconnect. Keep only sanitised counts and timing in the handoff.

## Render and review

Use PowerShell 7 from the root. Set `$work` to an empty access-restricted directory **outside the checkout**. Put `inventory.json` there with these fields. No secrets.

| Field | Required value |
| --- | --- |
| `pair` | Unique identifier such as `music-data-01`. Reuse it only with the exact original pair of claims. |
| `nodes` | JSON array of every worker IPv4 address, including public addresses. |
| `api` | Array of all control-plane public A answers, API backends, and Kubernetes Service IPv4. Compare the provider view, hostname resolution and EndpointSlices. |
| `admin` | Array of operator public IPv4s and every other administrative destination, including any public addresses behind private names. |

Each array needs at least one public IPv4. Private ranges are excluded separately. Validate completeness independently. Stop both writers and the proxy before any address, network or node change, including maintenance. Monitor provider and DNS changes while running. If the inventory becomes stale, stop immediately, refresh it, re-render, review and repeat isolation before resuming.

```powershell
$k = 'hosting/kubernetes'
kubectl kustomize "$k/bootstrap" -o "$work/bootstrap.yaml"
node "$k/render.js" "$work/inventory.json" "$work/workloads.yaml"
node "$k/probes.js" "$work/workloads.yaml" "$work/probes.yaml"
```

Inspect every resource. The renderer stages private inputs inside a temporary directory under ignored `hosting/node_modules` and removes it on exit. Check for remnants after interruption. Never apply raw templates. Use the same reviewed files for server-side dry run, diff and apply, one at a time. First the namespace alone (`$k/bootstrap/namespace.yaml`), then `bootstrap.yaml` including isolation, then `workloads.yaml` with both billable claims and **zero replicas**. Finally use `probes.yaml` only during the checks below.

```powershell
kubectl apply --server-side --dry-run=server --validate=strict -f $file
kubectl diff --server-side -f $file
# Review the actual diff and approve that exact file before this separate step.
kubectl apply --server-side -f $file
```

Stop on errors, unexpected defaults, ownership conflicts, unexplained drift, extra workloads or additional network policies. Diff exit 1 means changes, 0 means none. Check `kubectl -n music-data get networkpolicy,ciliumnetworkpolicy,svc,deploy,pvc`. No public Service, external IPs, host ports, ingress, gateway or public DNS changes. Verify PV identities, reclaim policy, pair labels and expected sizes. If binding waits for a consumer, verify before discovery using an isolated, reviewed mount check. On restart, a missing claim or changed UID means **stop before apply**. Creating just one fresh store invalidates replay.

## Prove isolation with Tap stopped

**These tests assume a private installation.** A paused edge still has a public Service and extra policies. If present, stop before probing. Removing them and restoring the public sites requires a separate plan. Test disk exclusion only on new, empty claims.

Before starting writers, verify both claims provide [ReadWriteOncePod](https://kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes). DigitalOcean documents ReadWriteOnce, which can allow two writers on one node. Confirm the CSI provisioner, attacher and resizer meet upstream requirements and verify actual exclusion on the selected storage class. With each new, empty claim in turn, review two temporary restricted pods using the approved Catalogue image and a sleep-only Node command. Mount the same claim in both pods, check UID 10001 can write a marker in the first and require the second to remain unscheduled **because of the claim conflict**. Delete the first normally, confirm the second can mount and read the marker, then remove the marker and the second pod. Wait for detachment. Never test this with a live pair. Stop on unsupported access mode or inconclusive results.

The real proxy uses the Catalogue image’s `/node` binary. [Service environment variables](https://kubernetes.io/docs/concepts/services-networking/service/#environment-variables) supply the other two workloads’ internal IPv4 destinations. Services must exist before pods. Only the proxy gets DNS and public IPv4 TCP 443. Unlike the [local four-host demo](../running-catalogue.md#run-the-built-image), the cluster accepts public repository and identity hostnames. It validates CONNECT authority, resolves A records again on each tunnel, rejects the whole set on one disallowed answer, then dials the checked numeric address. Tap handles TLS. HTTP, direct IP authorities, other ports and IPv6-only publishers may fail. The proxy cannot distinguish an ordinary public HTTPS service from an external PDS. DNS and arbitrary public tunnels remain possible, including to an omitted public admin address. Stop if this exposure is unacceptable.

Apply the three temporary probe pods using the review sequence. They run harmless listeners with the same selectors and **no data volumes**. Keep Tap and Catalogue at zero. Bring up only the proxy, checking the scale diff and actual endpoints.

```powershell
kubectl -n music-data scale deploy/proxy --current-replicas=0 --replicas=1
kubectl -n music-data rollout status deploy/proxy
kubectl -n music-data wait pod --all --for=condition=Ready --timeout=120s
kubectl -n music-data get pods,endpointslices -o wide
```

Use TCP-only checks from each pod, for example the allowed path below. Substitute the pod, IP and port for each check. Verify policy drops in the CNI or provider evidence. A refused connection, missing listener or failed name lookup alone proves nothing.

```powershell
$tcp = "const s=require('node:net').connect(+process.argv[2],process.argv[1]);s.setTimeout(3000,()=>{console.log('timeout');s.destroy()});s.on('connect',()=>{console.log('connected');s.end()});s.on('error',()=>console.log('error'))"
$tap = kubectl -n music-data get svc tap -o jsonpath='{.spec.clusterIP}'
kubectl -n music-data exec probe-catalogue -- /node -e $tcp $tap 2480
```

| Source | Must connect | Must be denied |
| --- | --- | --- |
| `probe-catalogue` | Tap 2480 | Proxy, DNS and direct public HTTPS |
| `probe-tap` | Proxy 3128 | Catalogue, DNS and direct public HTTPS |
| `deploy/proxy` | CoreDNS 53 TCP and UDP, approved public test host 443 | Tap, Catalogue and public port 80 |
| `probe-unrelated` | None | All three Services, DNS and public HTTPS |

- From **every** source test metadata `169.254.169.254:80` and `:443`, API Service and endpoints, worker private/public IPs (including kubelet 10250) and private/admin test listeners. Expect drops. Repeat against pod IPs and from a separately controlled unrelated namespace with known working egress. Never request a token or metadata body.
- Through `probe-tap` test the real proxy with an approved, controlled HTTPS endpoint. Check 403 for CONNECT to localhost, metadata, `kubernetes.default.svc.cluster.local`, an excluded address behind a hostname, mixed A records, a changed answer and a redirect there. Verify no forbidden connection was made. Use an existing controlled fixture, keep production DNS unchanged. Confirm a valid TLS tunnel still works. Check the proxy alone resolves external A records via CoreDNS.
- Verify policy enforcement, UID/GID 10001, runtime seccomp, no API token mount, read-only root and expected volumes. Inspect actual image IDs against the reviewed registry manifest, its amd64 child and config digest. Record source revision, digest, Kubernetes UID, node and timestamp. Stop on ambiguity.
- Delete only the temporary pods with `kubectl delete -f "$work/probes.yaml" --wait=true`. Confirm zero remaining probe endpoints. **Never leave the Tap-labelled probe or a second consumer running.**

## Start Catalogue and Tap

Only after all gates pass, verify exactly one proxy and **one matching pair**. Use the reviewed scales below. Start Catalogue first and check its storage and probes. Confirm `/feed` reports connecting or retrying with Tap down. If it reports blocked, resolve the cause. The Tap scale starts continuous relay traffic.

```powershell
kubectl -n music-data scale deploy/catalogue --current-replicas=0 --replicas=1
kubectl -n music-data rollout status deploy/catalogue
kubectl -n music-data port-forward --address 127.0.0.1 service/catalogue 8787:8787
# Separate terminal after verification
kubectl -n music-data scale deploy/tap --current-replicas=0 --replicas=1
kubectl -n music-data rollout status deploy/tap
node hosting/kubernetes/watch.js
```

Keep the watcher attended. Every 15 seconds it checks Catalogue’s channel and Tap’s relay cursor via a short-lived exec in Catalogue. Blocked feeds, missing access, reversed cursors or a cursor stationary for 60 seconds trigger a terminal alert and exit 1. Treat loss of monitor as an alert too. Test by stopping Tap and separately simulating a stationary cursor and blocked channel in isolation before relying on it. A quiet channel can be healthy. Alerts appear only in the operator’s terminal. Never expose Tap, open its channel for monitoring or use the observer.

1. Check [health, readiness and feed](../../apps/catalogue/api.md#operator-checks) separately. Trace the [three HTTP requests](../../apps/catalogue/api.md#follow-a-release) through the loopback port-forward with `$base = 'http://127.0.0.1:8787'`, checking the DID and recording URI returned for *North Pier (Single)*. Inspect actual mounts, probes, image identities, log rotation, restarts and network paths again.
2. Compare with the publisher’s PDS. Use PowerShell 7.4 or later with the same private `KUBECONFIG` and the `$band` and `$did` from the three requests. Verify the current service endpoint from the publisher DID document before using it below as `$pds`. Check matching full URI, CID and record value privately.

```powershell
$collection = 'uk.co.jedthompson.music.catalogue.recording'
$key = '3n5c54naqvk2l'
$record = "at://$($band.did)/$collection/$key"
$remote = Invoke-RestMethod "$pds/xrpc/com.atproto.repo.getRecord?repo=$did&collection=$collection&rkey=$key"
$indexed = kubectl -n music-data exec deploy/catalogue -- /node /app/catalogue.js get /data/catalogue.sqlite $record | ConvertFrom-Json
if (!$remote.cid -or $remote.uri -cne $record -or $indexed.uri -cne $record -or $indexed.cid -cne $remote.cid) { throw 'Index mismatch' }
$expected = [System.Text.Json.Nodes.JsonNode]::Parse(($remote.value | ConvertTo-Json -Depth 32))
$actual = [System.Text.Json.Nodes.JsonNode]::Parse(($indexed.value | ConvertTo-Json -Depth 32))
if ($null -eq $expected -or ![System.Text.Json.Nodes.JsonNode]::DeepEquals($expected, $actual)) { throw 'Record value mismatch' }
```

3. Record before/after pod UIDs, PVC UIDs and backing volume IDs. Stop one deployment at a time with `kubectl -n music-data scale deploy/tap --current-replicas=1 --replicas=0` (substitute `catalogue` for its test). Wait until the old pod is gone, check clean shutdown and retained claims, then scale to one. Check for zero overlap, restart port-forward and monitoring as needed, repeat the release lookup and compare again. Confirm an advancing live cursor and draining [outbox and resync buffers](https://github.com/bluesky-social/indigo/blob/4f47add43060c27e8a37d9d76482ecddf001fcd8/cmd/tap/README.md) from Catalogue. Restarting the same pair has worked. Recovery of edits missed during downtime remains unverified even with an advancing cursor.

The watcher reads [`/stats/cursors` from memory](https://github.com/bluesky-social/indigo/blob/4f47add43060c27e8a37d9d76482ecddf001fcd8/cmd/tap/server.go#L275-L282). Tap [saves and reloads](https://github.com/bluesky-social/indigo/blob/4f47add43060c27e8a37d9d76482ecddf001fcd8/cmd/tap/firehose.go#L359-L400) the relay’s replay position in `firehose_cursors` in `/data/tap.db`. The saved cursor can lag the live one. For a read-only inspection with SQLite `mode=ro&immutable=1`, wait for a clean Tap shutdown and keep Tap stopped until the inspection mount is gone. Immutable mode assumes the database cannot change.

## Stop, recover or roll back

- **Pause.** [Suspend Catalogue reconciliation](releases.md#pause-or-recover), then scale Tap, Catalogue and proxy to zero, in that order. Wait for deletion after each, including the 45-second grace period. Confirm no Pods, detachments complete and relay traffic stopped. Close tunnels and expire access. A stopped feed still leaves the worker and both disks billable. Record actual utilisation, system pods, CPU, RAM, disk growth, relay and queue samples, profile count versus 512, transfer by direction, inventory, time, remaining budget and next review.
- **Stalled or blocked** means stale reads are possible. Inspect `/feed`, proxy and relay connectivity, cursor, storage, resource pressure and buffers privately. Correct the cause before a restart with the same pair and replay enabled. Check the PDS again. A failed input may block repeatedly. Never clear the queue to force progress.
- **Upgrade or rollback** by pausing all three first, checking schema compatibility, restoring the exact reviewed revision and digest if needed, re-rendering with current exclusions, repeating review, isolation and startup. Recreate strategy plus single-pod claims guard writes. Never force-delete a writer, force-detach a volume, scale above one or start another pair on a partitioned node. Prove the old writer stopped first.
- **Missing data, replay gap or uncertain pairing** requires [replacing both stores](#replace-a-storage-pair).
- **Cleanup** requires the agreed end state and explicit authority. Check actual PV reclaim policies before any deletion. Retained volumes can survive PVC or cluster removal and keep billing. Verify provider inventory, snapshots and charges after approved cleanup. Never delete shared infrastructure to rehearse it.

## Replace a storage pair

**Keep Flux suspended and public traffic off until the released configuration matches the new pair.** Replacing disks after a replay gap has yet to be demonstrated on the hosted system.

1. Check the [private isolation requirements](#prove-isolation-with-tap-stopped) and [extra storage cost](../hosting.md#what-keeps-costing-money) before taking the sites offline. [Suspend Catalogue](releases.md#pause-or-recover), [pause public access](../../hosting/kubernetes/edge/README.md#pause-public-access) and stop the three private workloads in the order above. Preserve and isolate both old claims. Record claim names, UIDs and backing volumes.
2. Pick a new pair name in the operator inventory. The [installer](../../hosting/kubernetes/render.js) uses that name, but the [release renderer](../../hosting/kubernetes/deployment.js) selects a fixed pair. Arrange a reviewed change to that name and the [offline check](../../hosting/kubernetes/check.js) before resuming. A renderer change can [release all three apps](releases.md#before-merging).
3. Rebuild both stores through [installation and isolation](#render-and-review). Stop if the private installation conditions cannot be met. Check the new disk identities, compare records with the publisher and confirm the feed advances.
4. Inspect the actual promoted Catalogue Deployment. Its pair labels and `catalogue-<pair>` claim must match the new installation and Tap’s `tap-<pair>` claim. If they differ, stop. [Resume Flux](releases.md#pause-or-recover), verify the running claims and private reads again, then [restore public access](../../hosting/kubernetes/edge/README.md#restore-public-access). Account for retained disks until authorised cleanup.
