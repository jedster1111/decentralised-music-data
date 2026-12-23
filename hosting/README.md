# Private hosting trial

Local preparation for [008C](../docs/working/work-packages/008c-private-cluster.md). Each external change needs Jed’s agreement. [Catalogue is published](../docs/working/work-packages/008c-private-cluster.md#published-catalogue-image) and pinned in [release.json](kubernetes/release.json). No cloud spend or rollout is authorised. Keep credentials, private plans and operator inventory out of commits, Actions logs and artefacts. Never run Terraform locally.

## Try the safeguards offline

From the repository root with Node 26, npm 12 and kubectl 1.36, install the single YAML dependency once. These checks simulate the cluster workflow, storage and encryption, inspect workflow permissions, render the cluster resources with Kustomize and exercise the discovery filters. No kubeconfig needed.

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
4. Each manual workflow requires the exact reviewed 40-character SHA on main, a fresh dispatch and the correct protected environment. Check the diff and successful Check on that SHA before approval. If main moves, discard the request. [Deploy Player fallback](../.github/workflows/pages.yml) is separate and uses only the Player artefact from the current run. Leave `github-pages` untouched for this trial.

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

The [manual workflow](../.github/workflows/infrastructure.yml) can create the [trial VPC and DOKS cluster](terraform/main.tf) on GitHub-hosted runners. It stops on existing state. There is no update, import or destroy mode. Keep Terraform off the workstation. Jed approves each protected job, including his own requests. The names `hcp-plan` and `hcp-apply` identify GitHub environments only. One person still controls both.

### Before the first dispatch

1. Agree the team, exact main SHA, resource and bucket names, operator, end time, spending limit, cleanup and retained data with Jed **before creating credentials or resources**. Recheck [pricing](../docs/working/work-packages/008-hosting.md#what-it-would-cost), team usage, alerts, quota and taxes, including [Spaces](https://docs.digitalocean.com/products/spaces/details/pricing/) from the first bucket. Check the published Catalogue digest still pulls anonymously. Verify signatures and locked dependencies, including [Terraform](https://releases.hashicorp.com/terraform/1.17.3/) and [age](https://github.com/FiloSottile/age/releases/tag/v1.4.0). Review all privileged code, including [the IPv4 check](../scripts/tapProxy.js). Keep debug and tracing off.
2. Confirm the exact DOKS 1.36 patch and one `s-1vcpu-2gb` worker are available together in LON1 at the approved price. The [API](https://docs.digitalocean.com/reference/api/reference/kubernetes/) lists options separately. Require a pre-existing London [default VPC](https://docs.digitalocean.com/products/networking/vpc/how-to/set-default-vpc/) so the disposable VPC can be deleted. Leave the default alone. Confirm no `music-trial` VPC or cluster and no conflicts with the three ranges below, including secondary subnets, peering and operator networks. The [automated checks](cluster.js) cover names, primary VPC ranges and cluster pod and service ranges. Incomplete listings stop the run.
3. Have the administrator create **two new, dedicated** [London Standard buckets](https://docs.digitalocean.com/products/spaces/details/availability/) outside Terraform. Keep listing and objects private, CDN and website off. [Enable versioning](https://docs.digitalocean.com/products/spaces/how-to/enable-versioning/) before first writes. No other consumers, writers or automatic deletion policies. Inspect each [limited key](https://docs.digitalocean.com/products/spaces/how-to/manage-access/) and [expiring API token](https://docs.digitalocean.com/reference/api/create-personal-access-token/) privately against the table. Bucket writers can change ACLs or remove old versions. Keep administration outside CI. Check anonymous denial of listing and known objects including older versions as they appear.
4. Generate a random 32-byte [SSE-C key](https://developer.hashicorp.com/terraform/language/backend/s3#sse_customer_key) encoded as standard base64 and two distinct native age 1.4.0 key pairs using the same algorithm. Back up keys privately. Keep the review identity off GitHub. Set secrets on each protected environment only.

| Environment secret | `hcp-plan` including recheck | `hcp-apply` |
| --- | --- | --- |
| `DO_TEAM_ID` | [Account team UUID](https://docs.digitalocean.com/reference/api/reference/account/) from `account.team.uuid` | Same |
| `OPERATOR_IPV4`, `KUBERNETES_VERSION` | Single public IPv4 without prefix, full patch slug | Same |
| `DIGITALOCEAN_TOKEN` | Read token as below | Separate creation token |
| `STATE_BUCKET`, `PLAN_BUCKET` | Dedicated names | Same |
| `SPACES_KEY_ID`, `SPACES_SECRET_KEY` | State Read, plans Read/Write/Delete | Separate key with state Read/Write/Delete, plans Read |
| `SPACES_SSE_KEY` | State and lock encryption key | Same |
| `AGE_REVIEW_RECIPIENT`, `AGE_APPLY_RECIPIENT` | Operator and apply public keys | Omit |
| `AGE_APPLY_IDENTITY` | Omit | Single secret identity line for apply |

Both API tokens need `account:read`, [`vpc:read`](https://docs.digitalocean.com/reference/api/scopes/vpc/read/), [`kubernetes:read`](https://docs.digitalocean.com/reference/api/scopes/kubernetes/read/), `regions:read`, `sizes:read`, `actions:read` and `tag:read` for the provider’s default pool tag. Only apply adds [`vpc:create`](https://docs.digitalocean.com/reference/api/scopes/vpc/create/) and [`kubernetes:create`](https://docs.digitalocean.com/reference/api/scopes/kubernetes/create/). Exclude update, delete and `kubernetes:access_cluster`. These are team-wide scopes. Stop on a permissions failure and review what the provider actually needs.

### Plan, approve and recheck

1. Verify the required `check` and `validate` jobs passed on the push to the current main SHA. Dispatch **Create private trial cluster** on main with that full lowercase SHA and **first use** selected only for verified empty state history. Recheck source, permissions and spending approval before approving `hcp-plan`. Reject changed or stale requests. Do not re-run jobs.
2. The [driver](trial.js) uses the [pinned tools](trial-tools.sh), provider lock and runner-supplied AWS CLI v2 and gh. The planner cannot write state. Planning uses `-lock=false` inside a serialized workflow and checks unchanged version history and absent lock on either side. The private receipt records exact ciphertext versions and hashes. [Spaces](spaces.js) must reject a duplicate conditional receipt upload and retain its version. This tests conditional creation in the plan bucket. It does not simulate competing applies.
3. On a private workstation use a third key with Read on the plan bucket alone. Load `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `PLAN_BUCKET` and `AGE_REVIEW_IDENTITY_FILE` (absolute path) from secure storage. Use Node 26, AWS CLI v2 and age 1.4.0 in a clean checkout of the reviewed revision. Supply the numeric Actions run ID from the URL, full SHA and 64-character receipt digest from both the summary and waiting job. Never redirect or share the report.

```sh
node hosting/review.js RUN_ID COMMIT_SHA RECEIPT_DIGEST
```

4. The [verifier](review.js) checks `review/RUN_ID/1/receipt.json`, downloads both exact versions and decrypts only the report. Verify run, SHA, team, bucket, empty state, operator, patch and one-hour deadline. Require exactly two LON1 creations named `music-trial`. Expect the new VPC `10.210.0.0/20` and its cluster with pods `10.211.0.0/16`, services `10.212.0.0/19`, **HA off**, the single fixed worker, auto and surge upgrades off, Sunday 03:00 UTC maintenance, enabled control plane firewall allowing only the operator /32 and `skip_kube_config = true`. Check current inventory, remaining time and budget again. Reject any discrepancy.
5. Approve `hcp-apply` for that receipt alone. A fresh runner verifies the encrypted binary, regenerates the report, checks exact settings, inventory, current main, CI, state and expiry, then applies only the saved plan with [locking enabled](https://docs.digitalocean.com/products/spaces/reference/terraform-backend/). It requires a new state version and one lock version followed by a release delete marker. The same first-use check must reject the new state. No second apply runs.
6. Approve `hcp-plan` again for a fresh runner. Require matching settings and state and lock versions, live inventory checks and an empty plan. Privately record team, resource IDs, actual settings, state version, billing and elapsed time. Check encryption and ACLs on the new objects. Keep Kubernetes credentials off GitHub. Follow the [operator guide](kubernetes/README.md) only after separate rollout approval.

### Stop and reconcile

On a failure or cancellation freeze dispatches. **Check for billed resources even if apply failed.** Use the last safe stage label, private inventory, bucket history and lock to diagnose. A failed upload can lose the runner’s emergency state. Never enable tracing, bypass a lock, replay a plan, widen permissions or silently reset history. If first use requires a state write by planning, stop. Preserve private evidence and encrypted versions with their keys until reconciliation. Keep recovery remote and separately reviewed. No concurrent-writer or recovery drill has been run.

For a changed operator IP, withhold access until an authorised administrator verifies the cluster ID and replaces the old address with the new approved /32. Verify access and record the change. Never open the firewall to the world. The creation workflow cannot reconcile edits.

### Separately authorised cleanup

1. Stop runs and confirm no active writer. Reconcile the team and resource IDs against before/after inventory. Freeze workload changes. Account for any retained disks, snapshots and external services separately. Stop on uncertain ownership or shared dependencies.
2. With explicit cleanup approval, the administrator uses the DigitalOcean control panel to delete only the verified trial cluster. Avoid bulk deletion of associated resources. Confirm its worker is gone. Check the trial VPC ID and membership again and remove only that empty, non-default VPC. Do not alter the existing default. Check for residual workers, volumes, load balancers, addresses, snapshots and charges. Reconcile any partial creation the same way before rebuilding.
3. Remove trial secrets, revoke keys and tokens, and have the administrator purge consumed, expired or rejected plan objects including versions and delete markers within one day. After agreed retention and reconciliation, empty and delete only the approved trial buckets, including version histories. Verify billing after teardown. Any remaining team bucket keeps the subscription open. A rebuild requires fresh approval and empty dedicated state.
