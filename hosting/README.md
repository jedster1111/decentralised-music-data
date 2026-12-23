# Private London cluster

Operating instructions for [008C](../docs/working/work-packages/008c-private-cluster.md). Each external change needs Jed’s agreement. [Catalogue is published](../docs/working/work-packages/008c-private-cluster.md#published-catalogue-image) and pinned in [release.json](kubernetes/release.json). Review costs and obtain approval before creating the cluster. Keep credentials, private plans and operator inventory out of commits, Actions logs and artefacts. Never run Terraform locally.

## Try the safeguards offline

From the repository root with Node 26, npm 12 and kubectl 1.36, install the single YAML dependency once. These checks simulate the cluster workflow, private storage and plan verification, inspect workflow permissions, render the cluster resources with Kustomize and exercise the discovery filters. No kubeconfig needed.

```sh
npm --prefix hosting ci --ignore-scripts
node --test hosting/*.test.js
node hosting/kubernetes/check.js
```

For the image test in a clean checkout with Docker, Bash and tar, use a new temporary directory. The build needs public package access. The container tests disable networking. The directory holds the image archive and extracted layers and can be removed afterwards.

```sh
RUNNER_TEMP="$(mktemp -d)" GITHUB_SHA="$(git rev-parse HEAD)" bash hosting/check-image.sh catalogue-check
```

## Secure the release paths first

1. Verify the owner, repository, existing Pages deployment SHA and correct default branch. Configure [protected environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) **before enabling the workflows**. Allow the branch `main` only, no tags. Require explicit human review for each deployment, disable bypass and arrange a distinct approver if preventing self-review. Confirm enforcement with a rejected request. GitHub can otherwise create an unprotected environment when a job references a missing name.
2. Protect main, require review of all changes including workflows, lockfiles, scripts and Terraform, prevent force updates and require successful Check jobs. Keep untrusted contributors on forks with read-only tokens and no secrets. Limit repository write access to trusted release operators. Anyone able to push arbitrary workflow code inside this repository could request additional token permissions. Confirm organization and package policy, block write tokens on fork PRs and avoid privileged runners, shared caches and privileged PR triggers. Cancel any old queued deployment and never rerun an old Check from before the safeguard.
3. The initial install on main [already passed the Player checks](../docs/working/work-packages/008c-private-cluster.md#verification-after-merge). Repeat them when installing workflows in a new repository or changing Pages deployment. Compare the active Pages deployment SHA and the HTTP status, final URL and content hashes of [Player](https://music.jedthompson.co.uk/), its referenced JS and CSS and [OAuth metadata](https://music.jedthompson.co.uk/client-metadata.json) before and after that push and after a manual Check. Expect identical assets, client ID, callback, scope and deployment. On an untrusted fork PR inspect the runner permissions, secret availability and job list. Only [Check](../.github/workflows/check.yml) should run. It builds and tests, runs Terraform formatting, initialization without a backend and validation on GitHub, and never deploys.
4. Each manual workflow requires the exact reviewed 40-character SHA on main, a fresh dispatch and the correct protected environment. Check the diff and successful Check on that SHA before approval. If main moves, discard the request. [Deploy Player fallback](../.github/workflows/pages.yml) is separate and uses only the Player artefact from the current run. Keep `github-pages` separate from cluster deployment.

## Publish Catalogue before starting the cluster

**Expect immediate public access.** Our first Actions push created a public package. [GitHub documents visibility inheritance for workflow-created packages](https://docs.github.com/en/packages/managing-github-packages-using-github-actions-workflows/publishing-and-installing-a-package-with-github-actions#default-permissions-and-access-settings-for-packages-modified-through-workflows). Anyone may retain a copy from the first push. If private registry verification must happen first, stop and arrange a separately verified private destination.

For a future release obtain approval for public access at the exact SHA and destination. Check package ownership, Actions access and that the commit tag is unused. Review the Dockerfile, layer contents, dependencies and current security scans including [008B's outstanding findings](../docs/working/work-packages/008b-catalogue-runtime.md#tap-image-checks). Resolve or assess new findings before publication.

Dispatch [Publish Catalogue](../.github/workflows/catalogue.yml) and approve `catalogue-release`. This job alone needs package write. It builds linux/amd64 once, tests that image, checks every layer's file list and build history, and logs in with the temporary GitHub token only for publication. It pushes the source SHA tag and checks the pulled digest against the tested ID. A failed verification after push can leave a package behind. Investigate before retrying, never overwrite a known tag.

Confirm the [package settings](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility), linked repository, tag and version. Compare the digest printed by the push with the workflow summary and the package version page. Check the manifest’s config digest against the runner’s tested image ID when using the classic Docker image store. On a clean runner with an empty Docker config, pull anonymously by the **registry digest** from the summary.

```sh
image=ghcr.io/jedster1111/decentralised-music-data/catalogue
docker --config "$(mktemp -d)" pull --platform linux/amd64 "$image@$digest"
docker image inspect --format '{{.Id}} {{index .Config.Labels "org.opencontainers.image.revision"}}' "$image@$digest"
node scripts/checkCatalogueImage.js "$image@$digest"
```

Reconcile the registry manifest, its config digest, tested ID and source label. Docker versions may report the config or manifest as the image ID. Record both. Submit the independently verified SHA and digest in [release.json](kubernetes/release.json) as a separate reviewed change. Keep deployed and previous digests pullable. The release workflow has no cluster credentials.

## Create the private cluster once

The [manual workflow](../.github/workflows/infrastructure.yml) can create the [`music-data` VPC and DOKS cluster](terraform/main.tf) on GitHub-hosted runners. It stops on existing state. There is no update, import or destroy mode. Keep Terraform off the workstation. Jed approves each protected job, including his own requests. The names `hcp-plan` and `hcp-apply` identify GitHub environments only. One person still controls both.

### Before the first dispatch

1. Agree the team, exact main SHA, resource and bucket names, operator, ongoing costs, spending limit, cleanup and retained data with Jed **before creating credentials or resources**. Recheck [pricing](../docs/working/work-packages/008-hosting.md#what-it-would-cost), team usage, alerts, quota and taxes, including [Spaces](https://docs.digitalocean.com/products/spaces/details/pricing/) from the first bucket. Check the published Catalogue digest still pulls anonymously. Verify signatures and locked dependencies, including [Terraform](https://releases.hashicorp.com/terraform/1.17.3/). Review all privileged code, including [the IPv4 check](../scripts/tapProxy.js). Keep debug and tracing off.
2. Confirm the exact DOKS 1.36 patch and one `s-1vcpu-2gb` worker are available together in LON1 at the approved price. The [API](https://docs.digitalocean.com/reference/api/reference/kubernetes/) lists options separately. Require a pre-existing London [default VPC](https://docs.digitalocean.com/products/networking/vpc/how-to/set-default-vpc/) so the disposable VPC can be deleted. Leave the default alone. Confirm no `music-data` VPC or cluster and no conflicts with the three ranges below, including secondary subnets, peering and operator networks. The [automated checks](cluster.js) cover names, primary VPC ranges and cluster pod and service ranges. Incomplete listings stop the run.
3. Have the administrator create **two new, dedicated** [London Standard buckets](https://docs.digitalocean.com/products/spaces/details/availability/) outside Terraform. The London deployment already has both versioned buckets in the **Decentralised Music Data** project. Reuse them. Keep listing and objects private, CDN and website off. [Enable versioning](https://docs.digitalocean.com/products/spaces/how-to/enable-versioning/) before first writes. No other consumers, writers or automatic deletion policies. Inspect each [limited key](https://docs.digitalocean.com/products/spaces/how-to/manage-access/) and [expiring API token](https://docs.digitalocean.com/reference/api/create-personal-access-token/) privately against the table. Bucket writers can change ACLs or remove old versions. Keep administration outside CI. Check anonymous denial of listing and known objects including older versions as they appear.
4. Use the same random 32-byte [SSE-C key](https://developer.hashicorp.com/terraform/language/backend/s3#sse_customer_key) encoded as standard base64 in both protected environments. Keep its recovery copy safe. Never rotate it by rerunning setup. Only the plan and apply jobs need Spaces keys. Revoke any obsolete review key before storing a plan.

| Environment secret | `hcp-plan` including recheck | `hcp-apply` |
| --- | --- | --- |
| `DO_TEAM_ID` | [Account team UUID](https://docs.digitalocean.com/reference/api/reference/account/) from `account.team.uuid` | Same |
| `OPERATOR_IPV4`, `KUBERNETES_VERSION` | Single public IPv4 without prefix, full patch slug | Same |
| `DIGITALOCEAN_TOKEN` | Read token as below | Separate creation token |
| `STATE_BUCKET`, `PLAN_BUCKET` | Dedicated names | Same |
| `SPACES_KEY_ID`, `SPACES_SECRET_KEY` | State Read, plans Read/Write/Delete | Separate key with state Read/Write/Delete, plans Read |
| `SPACES_SSE_KEY` | State and lock encryption key | Same |

Both API tokens need `account:read`, [`vpc:read`](https://docs.digitalocean.com/reference/api/scopes/vpc/read/), [`kubernetes:read`](https://docs.digitalocean.com/reference/api/scopes/kubernetes/read/), `regions:read`, `sizes:read`, `actions:read` and `tag:read` for the provider’s default pool tag. Only apply adds [`vpc:create`](https://docs.digitalocean.com/reference/api/scopes/vpc/create/) and [`kubernetes:create`](https://docs.digitalocean.com/reference/api/scopes/kubernetes/create/). Exclude update, delete and `kubernetes:access_cluster`. These are team-wide scopes. Stop on a permissions failure and review what the provider actually needs.

### Plan, approve and recheck

1. After `check` and `validate` pass on main, dispatch **Create London cluster** with the reviewed main SHA. Select **first use** only for empty state history. Approve `hcp-plan` for that run.
2. Open the **plan summary** on the GitHub Actions run. Expect two additions in London, no changes or removals. Check the dedicated VPC, one 1 vCPU / 2 GiB worker, HA and autoscaling off, and control plane restricted to one operator IP. Confirm the price and UTC deadline. If anything differs or the hour expires, withhold approval and request a fresh plan.
3. Approve `hcp-apply` on that run only after review. A fresh runner checks the saved bytes, settings, inventory, current main, state and deadline before applying the exact plan with [state locking](https://docs.digitalocean.com/products/spaces/reference/terraform-backend/).
4. Approve `hcp-plan` again for the automatic follow-up check. Require an empty plan and matching state and lock history. [Assign the cluster](https://docs.digitalocean.com/products/projects/how-to/move-resources/) to the dedicated project in DigitalOcean. VPCs [remain team-wide](https://docs.digitalocean.com/products/projects/details/features/). Leave application rollout to the [Kubernetes guide](kubernetes/README.md).

The summary is public. The [driver](deploy.js) renders only the configuration accepted by [the plan checks](cluster.js). Never publish Terraform output, bucket names, addresses, keys or state. The [saved binary](https://developer.hashicorp.com/terraform/cli/commands/plan) can contain sensitive settings. The job writes it once to private, versioned Spaces storage and passes a timestamp and digest to apply through GitHub. The plan has no extra client-side encryption. Anyone with read access to the plan bucket can read it. Terraform state and the lock remain encrypted with SSE-C. No private report, workstation key or local Terraform command is needed.

### Stop and reconcile

On a failure or cancellation freeze dispatches. **Check for billed resources even if apply failed.** Use the last safe stage label, private inventory, bucket history and lock to diagnose. A failed upload can lose the runner’s emergency state. Never enable tracing, bypass a lock, replay a plan, widen permissions or silently reset history. If first use requires a state write by planning, stop. Keep private plans, encrypted state versions and recovery keys safe until reconciliation. Keep recovery remote and separately reviewed. No concurrent-writer or recovery drill has been run.

For a changed operator IP, withhold access until an authorised administrator verifies the cluster ID and replaces the old address with the new approved /32. Verify access and record the change. Never open the firewall to the world. The creation workflow cannot reconcile edits.

### Separately authorised cleanup

1. Stop runs and confirm no active writer. Reconcile the team and resource IDs against before/after inventory. Freeze workload changes. Account for any retained disks, snapshots and external services separately. Stop on uncertain ownership or shared dependencies.
2. With explicit cleanup approval, the administrator uses the DigitalOcean control panel to delete only the verified `music-data` cluster. Avoid bulk deletion of associated resources. Confirm its worker is gone. Check the `music-data` VPC ID and membership again and remove only that empty, non-default VPC. Do not alter the existing default. Check for residual workers, volumes, load balancers, addresses, snapshots and charges. Reconcile any partial creation the same way before rebuilding.
3. Remove deployment secrets, revoke keys and tokens, and have the administrator purge consumed, expired or rejected plan objects including versions and delete markers within one day. After agreed retention and reconciliation, empty and delete only the approved deployment buckets, including version histories. Verify billing after teardown. Any remaining team bucket keeps the subscription open. A rebuild requires fresh approval and empty dedicated state.
