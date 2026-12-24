# London cluster

[Release an app](#release-an-app) · [Verify London](#see-whats-live) · [Operator maintenance](#pause-or-recover) · [Infrastructure](#deploy-the-london-cluster)

## Try the safeguards offline

From the repository root with Node 26, npm 12 and kubectl 1.36, install the single YAML dependency once. These checks inspect workflow permissions, render the cluster resources with Kustomize and exercise the discovery filters. GitHub runs Terraform. No kubeconfig needed.

```sh
npm --prefix hosting ci --ignore-scripts
node --test hosting/*.test.js
node hosting/kubernetes/check.js
```

For the image test in a clean checkout with Docker, Bash and tar, use a new temporary directory. The build needs public package access. The container tests disable networking. The directory holds the image archive and extracted layers and can be removed afterwards.

```sh
RUNNER_TEMP="$(mktemp -d)" GITHUB_SHA="$(git rev-parse HEAD)" bash hosting/check-image.sh catalogue-check
```

## Release an app

Review the public contents **before merging**. [Check](../.github/workflows/check.yml) runs on pushes, pull requests and manual checks. Only a push to protected `main` in this repository can publish Player, Artist or Catalogue, after `check` and `validate` both succeed. Keep repository and package write access restricted to trusted deployers. A writer can change the workflow or point Flux at a different pod template, including one that mounts private data.

Keep untrusted contributions on forks with read-only tokens and no secrets. Require both jobs on `main` and prevent force pushes and deletion. Review workflow edits, release inputs, dependencies and public layer contents. Check [package access](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility), including every linked repository. Restrict the [Terraform environments](#deploy-the-london-cluster) to `main`, require manual approval without bypass and verify the reviewed SHA before approving. Never rerun old deployment workflows.

Each app compares its last promoted commit with the checked revision. [Release inputs](select-release.js) include these paths. Update the list and its tests when adding a build input.

| Change | Apps |
| --- | --- |
| [Player](../apps/player/) or [Player overlay](kubernetes/player/) | Player |
| [Artist](../apps/artist/) or [Artist overlay](kubernetes/artist/) | Artist |
| [Web template](kubernetes/browser/), browser image or Caddyfile | Both browsers |
| [Catalogue](../apps/catalogue/) or its [Deployment](kubernetes/workloads/catalogue/) | Catalogue |
| Shared code, Lexicons, root packages or [release renderer](kubernetes/deployment.js) | All three |
| Documentation alone, operator networking or Terraform | None |

Each selected app rebuilds even for a settings change. The [publisher](publish.sh) tests the exact image, verifies its digest anonymously, then publishes **one Deployment** alongside it at `ghcr.io/jedster1111/decentralised-music-data/<app>`. The image tag is the commit SHA. The Deployment tag is `deployment-<sha>`. Only after anonymous retrieval and comparison can the `deployment` tag move. Public packages can be copied immediately. Never include credentials, private inventory, logs or databases.

The first release creates all three tags. Later releases queue independently per app. A newer push can supersede an older run. A failed check moves no tags. The next green push picks up any outstanding changes, even if that push only edits documentation. A failed publication can leave versioned files behind. Check the app summary and retry the failed job on current `main` or merge a fix. Never rerun an old manual publisher.

### See what's live

The [Actions summary](https://github.com/jedster1111/decentralised-music-data/actions/workflows/check.yml) gives the source SHA, image and Deployment digests. From the [approved workstation](kubernetes/README.md#reconnect-to-the-running-demo), check London separately.

```sh
kubectl -n flux-system get ocirepositories,kustomizations
kubectl -n music-data get deploy,pvc
kubectl -n music-data get pods -o custom-columns='NAME:.metadata.name,IMAGE:.status.containerStatuses[*].imageID'
```

Allow a few minutes. Both Flux resources should be Ready. Match the Deployment digest to the OCIRepository's `status.artifact.revision` and Kustomization's `status.lastAppliedRevision`. Match the app image digest to its running pod. Check the changed asset on [Player](https://music.jedthompson.co.uk/) or [Artist](https://artist.jedthompson.co.uk/), the site's `/client-metadata.json`, [artist search](https://catalogue.jedthompson.co.uk/artists?q=tide) and the [private feed](kubernetes/README.md#reconnect-to-the-running-demo). A ready Catalogue can still be serving a stale index.

### Pause or recover

Before operator maintenance run `flux suspend kustomization catalogue -n flux-system` (or substitute `artist` or `player`). Check suspension and let any in-flight rollout finish. Publishing continues during suspension. Verify the latest release, available capacity and original claim pair before `flux resume kustomization catalogue -n flux-system`. Flux can undo manual edits or restore a deleted Deployment. Suspend before withdrawing an app or stopping discovery.

For a bad release, revert or fix the affected inputs on `main`, check publication, then verify readiness and HTTPS again. Keep previous good digests. Never restore a Catalogue build predating the [active publisher checks](../docs/working/work-packages/008e-public-catalogue.md#private-update). Never start a second writer, force a replacement or reapply the private installation to roll out an app.

### Install Flux once

Use the verified [Flux v2.10.2 CLI](https://github.com/fluxcd/flux2/releases/tag/v2.10.2), kubectl 1.36 and the hosting dependency above. Confirm capacity first. From PowerShell 7 with the London kubeconfig, render into a private operator directory and inspect before applying.

```powershell
node hosting/kubernetes/flux/controllers.js > "$work/controllers.yaml"
kubectl apply --server-side -f "$work/controllers.yaml"
kubectl -n flux-system get deployments
```

The [renderer](kubernetes/flux/controllers.js) drops upstream cluster-wide bindings, pins both controllers and confines watches to `flux-system`. Keep Secrets out of that namespace. Check the worker logs for permission errors. **Activation** is a separate operator action after verifying all three public releases and their writers. Review [apps.yaml](kubernetes/flux/apps.yaml), then run `kubectl apply --server-side -f hosting/kubernetes/flux/apps.yaml`. Each account can get and patch one named Deployment and list Pods and ReplicaSets in `music-data` for readiness. Flux polls every two minutes. Services, policies, disks, edge, Tap and proxy remain operator-managed.

## Browser images

In a clean checkout after `npm ci` and `npm run generate`, use Bash with Docker, curl and tar. These checks replace the local `dist/` for each app.

```sh
export GITHUB_SHA="$(git rev-parse HEAD)"
for app in artist player; do
  RUNNER_TEMP="$(mktemp -d)" bash hosting/check-browser.sh "$app" "$app-check" || exit 1
done
kubectl kustomize hosting/kubernetes/artist
kubectl kustomize hosting/kubernetes/player
kubectl kustomize hosting/kubernetes/edge
```

[The image check](check-browser.sh) builds Player with `--mode cluster` for the [fixed public API](../docs/running-catalogue.md#browse-in-player). Each image serves just its own files on port 8080. To try Artist at its loopback sign-in origin, stop any local dev server and run `docker run --rm --read-only --cap-drop ALL -p 127.0.0.1:5180:8080 artist-check`. For Player use `5174` and `player-check`. The public API denies browser reads from loopback. The library and direct playback work independently.

The [Artist](kubernetes/artist/kustomization.yaml) and [Player](kubernetes/player/kustomization.yaml) pins are installation baselines. Routine releases substitute the published digest. Keep Service selectors and [edge isolation](kubernetes/edge/README.md) in sync when changing the installation.

## Deploy the London cluster

The [GitHub Actions workflow](../.github/workflows/infrastructure.yml) runs the Terraform CLI against the [London configuration](terraform/main.tf). Use the same workflow for an initial deployment and a partial apply. Keep the existing state, including its encryption key. Keep Terraform off the workstation.

### Access

The `hcp-plan` and `hcp-apply` names refer to protected GitHub environments. The [two private, versioned Spaces buckets](../docs/working/work-packages/008c-spaces.md) already exist in **Decentralised Music Data**. Leave public listing, CDN and website hosting off. Keep the same [SSE-C key](https://developer.hashicorp.com/terraform/language/backend/s3#sse_customer_key) in both environments and keep a recovery copy. Never rerun setup to replace that key.

| Environment secret | `hcp-plan` | `hcp-apply` |
| --- | --- | --- |
| `OPERATOR_IPV4`, `KUBERNETES_VERSION` | Single public IPv4 without prefix, full patch slug | Same |
| `DIGITALOCEAN_TOKEN` | Read token as below | Separate creation token |
| `DO_TEAM_ID` | Unused | Expected DigitalOcean team UUID from the original setup |
| `STATE_BUCKET`, `PLAN_BUCKET` | Dedicated names | Same |
| `SPACES_KEY_ID`, `SPACES_SECRET_KEY` | State Read, plans Read/Write/Delete | Separate key with state Read/Write/Delete, plans Read |
| `SPACES_SSE_KEY` | State and lock encryption key | Same |

Both DigitalOcean tokens use `account:read`, [`vpc:read`](https://docs.digitalocean.com/reference/api/scopes/vpc/read/), [`kubernetes:read`](https://docs.digitalocean.com/reference/api/scopes/kubernetes/read/), `regions:read`, `sizes:read`, `actions:read` and `tag:read`.

Only `hcp-apply` adds [`vpc:create`](https://docs.digitalocean.com/reference/api/scopes/vpc/create/), [`kubernetes:create`](https://docs.digitalocean.com/reference/api/scopes/kubernetes/create/) and [`tag:create`](https://docs.digitalocean.com/reference/api/scopes/tag/create/). The provider tags the default node pool with `terraform:default-node-pool` even when the configuration specifies no tags. These scopes apply across the team. Exclude update, delete and `kubernetes:access_cluster`.

### Plan, approve and recheck

1. After the checks on `main` pass, dispatch **Create London cluster** with that commit SHA. Approve `hcp-plan`. Terraform reads the remote state and saves the proposed plan privately.
2. Review the **plan summary** on the GitHub run against [the intended resources](terraform/main.tf) and [cost](../docs/working/work-packages/008-hosting.md#what-it-would-cost). The current configuration uses one 1 vCPU / 2 GiB London worker, HA and autoscaling off, and a control plane restricted to the operator’s IP. Approve only agreed changes. If the operator IP or settings changed since planning, reject the pending apply and start a new plan.
3. Approve `hcp-apply` on the same run. After verifying the saved file’s checksum, the job uses the apply token to check the active [account and team](https://docs.digitalocean.com/reference/api/reference/account/) and [list clusters](https://docs.digitalocean.com/reference/api/reference/kubernetes/). If both reads pass, it runs [Terraform apply](https://developer.hashicorp.com/terraform/cli/commands/apply) with locking and follows it with a new plan. Expect no remaining changes.
4. [Move the cluster](https://docs.digitalocean.com/products/projects/how-to/move-resources/) to **Decentralised Music Data** in the control panel. VPCs [remain team-wide](https://docs.digitalocean.com/products/projects/details/features/). Use the [Kubernetes guide](kubernetes/README.md) for application rollout.

The summary and logs are public. Keep raw Terraform output, addresses and credentials private. Anyone with read access to the plan bucket can read the [saved binary](https://developer.hashicorp.com/terraform/cli/commands/plan). State and the lock use SSE-C. The plan job has read-only state access, so it runs with `-lock=false`. Keep GitHub Actions as the only writer and all runs in the same concurrency group.

### Stop and reconcile

**If DigitalOcean rejects a request**, check which operation failed. Planning uses a different token.

- If the account check fails, verify the apply token and expected team in `hcp-apply`.
- If the account passes but the cluster list fails, check Kubernetes read access for that token.
- If both reads pass and creation returns 401, check the apply token’s create scopes, including `tag:create`. If they match, ask DigitalOcean to trace the failed request before widening access.

If apply fails, check DigitalOcean for resources and charges. Fix the cause and start a new plan against the same backend. Terraform normally records completed changes before exiting. If the plan conflicts with the actual resources, check state and lock history before proceeding. Never replay an old plan, reset state or bypass a lock. Rebuild dedicated infrastructure when simpler and within scope. Leave the default network and other services alone.

If the operator IP changes, verify the new address and update both environments. Keep access restricted to a single approved /32. Changes that need additional API permissions require a separate decision.

### Separately authorised cleanup

1. Stop runs and confirm no active writer. Reconcile the team and resource IDs against before/after inventory. Freeze workload changes. Account for any retained disks, snapshots and external services separately. Stop on uncertain ownership or shared dependencies.
2. With explicit cleanup approval, the administrator uses the DigitalOcean control panel to delete only the verified `music-data` cluster. Avoid bulk deletion of associated resources. Confirm its worker is gone. Check the `music-data` VPC ID and membership again and remove only that empty, non-default VPC. Do not alter the existing default. Check for residual workers, volumes, load balancers, addresses, snapshots and charges. Reconcile any partial creation the same way before rebuilding.
3. Remove deployment secrets, revoke keys and tokens, and have the administrator purge consumed, expired or rejected plan objects including versions and delete markers within one day. After agreed retention and reconciliation, empty and delete only the approved deployment buckets, including version histories. Verify billing after teardown. Any remaining team bucket keeps the subscription open. A rebuild requires fresh approval and empty dedicated state.
