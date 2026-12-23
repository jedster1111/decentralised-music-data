# Private London cluster

Operating instructions for [008C](../docs/working/work-packages/008c-private-cluster.md). Each external change needs Jed’s agreement. [Catalogue is published](../docs/working/work-packages/008c-private-cluster.md#published-catalogue-image) and pinned in [release.json](kubernetes/release.json). Review costs and obtain approval before creating the cluster. Keep credentials, private plans and operator inventory out of commits, Actions logs and artefacts. Never run Terraform locally.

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

## Secure the release paths first

1. Verify the owner, repository, existing Pages deployment SHA and correct default branch. Configure [protected environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) **before enabling the workflows**. Allow the branch `main` only, no tags. Require explicit human review for each deployment, disable bypass and arrange a distinct approver if preventing self-review. Confirm enforcement with a rejected request. GitHub can otherwise create an unprotected environment when a job references a missing name.
2. Protect main, require review of all changes including workflows, lockfiles, scripts and Terraform, prevent force updates and require successful Check jobs. Keep untrusted contributors on forks with read-only tokens and no secrets. Limit repository write access to trusted release operators. Anyone able to push arbitrary workflow code inside this repository could request additional token permissions. Confirm organization and package policy, block write tokens on fork PRs and avoid privileged runners, shared caches and privileged PR triggers. Cancel any old queued deployment and never rerun an old Check from before the safeguard.
3. The initial install on main [already passed the Player checks](../docs/working/work-packages/008c-private-cluster.md#verification-after-merge). Repeat them when installing workflows in a new repository or changing Pages deployment. Compare the active Pages deployment SHA and the HTTP status, final URL and content hashes of [Player](https://music.jedthompson.co.uk/), its referenced JS and CSS and [OAuth metadata](https://music.jedthompson.co.uk/client-metadata.json) before and after that push and after a manual Check. Expect identical assets, client ID, callback, scope and deployment. On an untrusted fork PR inspect the runner permissions, secret availability and job list. Only [Check](../.github/workflows/check.yml) should run. It builds and tests, runs Terraform formatting, initialization without a backend and validation on GitHub, and never deploys.
4. Each manual workflow requires the exact reviewed 40-character SHA on main, a fresh dispatch and the correct protected environment. Check the diff and successful Check on that SHA before approval. If main moves, discard the request. [Deploy Player fallback](../.github/workflows/pages.yml) is separate and uses only the Player artefact from the current run. Keep `github-pages` separate from cluster deployment.

## Publish an application image

**Expect immediate public access.** Our first Actions push created a public package. [GitHub documents visibility inheritance for workflow-created packages](https://docs.github.com/en/packages/managing-github-packages-using-github-actions-workflows/publishing-and-installing-a-package-with-github-actions#default-permissions-and-access-settings-for-packages-modified-through-workflows). Anyone may retain a copy from the first push. If private registry verification must happen first, stop and arrange a separately verified private destination.

For a future release obtain approval for public access at the exact SHA and destination. Check package ownership, Actions access and that the commit tag is unused. Review the Dockerfile, layer contents, dependencies and current security scans including [008B's outstanding findings](../docs/working/work-packages/008b-catalogue-runtime.md#tap-image-checks). Resolve or assess new findings before publication.

Dispatch [Publish application image](../.github/workflows/catalogue.yml) for one of `catalogue`, `artist` or `player`. Check the app and revision in the run title before approving `catalogue-release`, the existing protected environment for all three images. This job alone needs package write. It builds linux/amd64 once, tests that image, checks every layer's file list and build history, and logs in with the temporary GitHub token only for publication. It pushes the source SHA tag and checks the pulled digest against the tested ID. A failed verification after push can leave a package behind. Investigate before retrying, never overwrite a known tag.

Confirm the [package settings](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility), linked repository, tag and version. Compare the digest printed by the push with the workflow summary and the package version page. Check the manifest’s config digest against the runner’s tested image ID when using the classic Docker image store. On a clean runner with an empty Docker config, pull anonymously by the **registry digest** from the summary.

```sh
image=ghcr.io/jedster1111/decentralised-music-data/catalogue
docker --config "$(mktemp -d)" pull --platform linux/amd64 "$image@$digest"
docker image inspect --format '{{.Id}} {{index .Config.Labels "org.opencontainers.image.revision"}}' "$image@$digest"
node scripts/checkCatalogueImage.js "$image@$digest"
```

Reconcile the registry manifest, its config digest, tested ID and source label. Docker versions may report the config or manifest as the image ID. Record both. Submit the independently verified Catalogue SHA and digest in [release.json](kubernetes/release.json) as a separate reviewed change. Keep deployed and previous digests pullable. The release workflow has no cluster credentials.

## Browser images

In a clean checkout after `npm ci` and `npm run generate`, use Bash with Docker, curl and tar. These checks replace the local `dist/` for each app. The separate Pages job always runs its own default build.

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

For each approved browser release, repeat the anonymous pull and label check above with the selected app in the image path. Skip the Catalogue-specific script. In the [Artist](kubernetes/artist/kustomization.yaml) or [Player](kubernetes/player/kustomization.yaml) overlay, add an `images` entry with `name: browser.invalid/unreleased`, `newName: ghcr.io/jedster1111/decentralised-music-data/artist` (or `player`) and the verified `digest: sha256:…`. Record the source commit alongside it. Never apply the placeholder. Check the rendered digest, selectors, namespace isolation and available memory on the existing worker. Each pod requests 32 MiB and has a 64 MiB limit.

Review the server diff for just that overlay, apply it and verify the running image and internal Service. [Enable Artist separately](kubernetes/edge/README.md#artist). Player stays internal until [cutover](../docs/working/work-packages/008g-player-cutover.md). Neither app needs Terraform, another volume or another load balancer.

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
