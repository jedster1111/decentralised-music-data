# Private hosting trial

Local preparation for [008C](../docs/working/work-packages/008c-private-cluster.md). Each external change needs Jed’s agreement. There is no authorised spend or published release in this checkout. Keep credentials, private plans and operator inventory out of commits, Actions logs and artefacts. Never run Terraform locally.

## Try the safeguards offline

From the repository root with Node 26, npm 12 and kubectl 1.36, install the single YAML dependency once. These checks simulate the HCP API, inspect workflow permissions, render the cluster resources with Kustomize and exercise the discovery filters. No kubeconfig needed.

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
3. With Jed’s approval, install **all** workflows together on the default branch. Compare the active Pages deployment SHA and the HTTP status, final URL and content hashes of [Player](https://music.jedthompson.co.uk/), its referenced JS and CSS and [OAuth metadata](https://music.jedthompson.co.uk/client-metadata.json) before and after that push and after a manual Check. Expect identical assets, client ID, callback, scope and deployment. On an untrusted fork PR inspect the runner permissions, secret availability and job list. Only [Check](../.github/workflows/check.yml) should run. It builds and tests, runs Terraform formatting, initialization without a backend and validation on GitHub, and never deploys.
4. Each manual workflow requires the exact reviewed 40-character SHA on main, a fresh dispatch and the correct protected environment. Check the diff and successful Check on that SHA before approval. If main moves, discard the request. [Deploy Player fallback](../.github/workflows/pages.yml) is separate and uses only the Player artefact from the current run. Leave `github-pages` untouched for this trial.

## Publish Catalogue before starting the clock

After approval of the exact SHA, destination and visibility, check package ownership, Actions access and that the commit tag is unused. Review the Dockerfile, layer contents, dependencies and current security scans including [008B's outstanding findings](../docs/working/work-packages/008b-catalogue-runtime.md#tap-image-checks). Resolve or assess new findings before publication.

Dispatch [Publish Catalogue](../.github/workflows/catalogue.yml) and approve `catalogue-release`. This job alone needs package write. It builds linux/amd64 once, tests that image, checks every layer's file list and build history, and logs in with the temporary GitHub token only for publication. It pushes the source SHA tag and checks the pulled digest against the tested ID. A failed verification after push can leave a package behind. Investigate before retrying, never overwrite a known tag.

Confirm the [package settings](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility) and make only the approved Catalogue package public. Treat this as permanent. On a clean runner with an empty Docker config, pull anonymously by the **registry digest** from the summary.

```sh
image=ghcr.io/jedster1111/decentralised-music-data/catalogue
docker --config "$(mktemp -d)" pull --platform linux/amd64 "$image@$digest"
docker image inspect --format '{{.Id}} {{index .Config.Labels "org.opencontainers.image.revision"}}' "$image@$digest"
node scripts/checkCatalogueImage.js "$image@$digest"
```

Reconcile the registry manifest, its config digest, tested ID and source label. Docker versions may report the config or manifest as the image ID. Record both. Submit the independently verified SHA and digest in [release.json](kubernetes/release.json) as a separate reviewed change. Keep deployed and previous digests pullable. No workflow has cluster credentials.

## Establish the private workspace

**First verify Free supports the role split.** The [edition overview](https://developer.hashicorp.com/terraform/cloud-docs/overview) and [team documentation](https://developer.hashicorp.com/terraform/cloud-docs/users-teams-organizations/teams) leave access uncertain. Check actual entitlements, team tokens and workspace isolation without adding provider credentials. Stop and discuss alternatives if unavailable.

- The state administrator creates an empty, dedicated, private API-driven workspace in an approved organisation. Use remote execution, Terraform 1.17.3 and root directory. Disable VCS, auto-apply, triggers, state sharing and inherited access or variable sets. Check the state version history, retention, recovery permissions and free usage limit. Keep a separate human recovery administrator.
- Create two workspace-only teams. Prefer [custom run permissions](https://developer.hashicorp.com/terraform/cloud-docs/users-teams-organizations/permissions/workspace) for Plan and Apply with no direct state or variable access if supported. Built-in Plan can read state and Write can modify it. Confirm the actual effective permissions are acceptable. Never supply owner or organisation tokens. Use separate expiring team tokens as environment-only secrets named `HCP_TOKEN` in `hcp-plan` and `hcp-apply`, respectively. Set repository variable `HCP_WORKSPACE_ID` to the immutable workspace ID. No DigitalOcean credentials in GitHub.
- Before provisioning, demonstrate with a harmless saved plan in a separate empty workspace using the same role model that the planner can upload and plan but cannot confirm, and the approver can confirm. Verify a second runner sees the same state, simultaneous confirmations cannot write concurrently and an old saved plan becomes unusable after another apply. Check [state history and rollback](https://developer.hashicorp.com/terraform/cloud-docs/workspaces/state) there. Do not roll back real state as a test. Revoke temporary access.
- Only then put an [expiring scoped DigitalOcean token](https://docs.digitalocean.com/reference/api/create-personal-access-token/) in HCP as sensitive environment variable `DIGITALOCEAN_TOKEN`. Start with [cluster creation and required reads](https://docs.digitalocean.com/reference/api/scopes/kubernetes/create/) plus VPC creation and reads. Review effective implied scopes. Exclude credential download, registry access, billing, deletion and unrelated resources. Grant cluster updates only for agreed changes. Rotate by installing and testing a replacement then revoking the prior token. On suspected exposure revoke immediately, stop runs and review activity and state history.

## Plan, review and recheck

1. Confirm [LON1 availability](https://docs.digitalocean.com/products/kubernetes/details/availability/), quota, stock, bundled `s-1vcpu-2gb` price and latest available supported 1.36 patch via the team’s Kubernetes options. Set HCP Terraform variables `kubernetes_version` to that full slug and `operator_ipv4` to the verified public IPv4 of the approved workstation. Check all team VPC, pod and service ranges for [overlap](https://docs.digitalocean.com/products/kubernetes/how-to/create-clusters/#create-with-vpc-native) with [the proposed ranges](terraform/main.tf). Confirm default VPC handling and ability to remove the dedicated network. Stop on conflicts.
2. Dispatch [Private infrastructure](../.github/workflows/infrastructure.yml) with the reviewed SHA. Approve planning only after checking the code can be trusted with provider access. [The client](hcp.js) uploads just the module and lock as a [provisional version](https://developer.hashicorp.com/terraform/cloud-docs/api-docs/configuration-versions), disables automatic queueing and requests a [saved plan](https://developer.hashicorp.com/terraform/cloud-docs/api-docs/run). GitHub sees identifiers and resource counts. Read the actual plan privately in HCP.
3. Compare workspace, run ID, configuration version, SHA and Actions run number to the summary and HCP message. Expect a dedicated `music-trial` VPC and one DOKS cluster, **ha = false**, skip_kube_config enabled, one fixed worker, autoscaling and surge disabled, VPC-native subnets, firewall restricted to the operator /32, no replacements or removals. Check [upgrade notices](https://docs.digitalocean.com/products/kubernetes/how-to/upgrade-cluster/) before Sunday 03:00–07:00 UTC. Patch manually through reviewed plans. Security and end-of-support upgrades can still be forced. One worker means downtime. Recheck networking and volumes afterwards.
4. Before approving **that run** in `hcp-apply`, record Jed's authorised spend, exact UTC stop time, operator and agreed resource end state. Check taxes, allowance, team egress and [alerts](https://docs.digitalocean.com/platform/billing/spend-alerts/) at team baseline plus $25 and $40. Alerts do not cap spend. [Illustrative rates](../docs/working/work-packages/008-hosting.md#what-it-would-cost) give $12/month for C infrastructure or $12.90 with both retained disks. With the later $12 HTTP balancer and TLS disk, $25 total or $37 with a larger worker. No edge or frontend resources in C.
5. Approval confirms only that saved run, within an hour of creation. [HCP discards stale plans](https://developer.hashicorp.com/terraform/cloud-docs/workspaces/run/modes-and-options). Never confirm directly, bypass concurrency or force-unlock an active run. Cancel and discard on changed inputs, drift, uncertainty or expiry. An interrupted Actions job may leave HCP running. Check its status, actual resources and state privately before retrying.
6. After apply, approve the fresh `hcp-plan` recheck. Require zero changes, no kubeconfig in state, expected resource IDs, firewall and actual HA setting. A failed recheck does not undo billing. If operator IP changes, update only the private variable, review and confirm a firewall-only update through the same flow, verify old access is denied and new access works. Never open access to all IPs.

Continue with the [workstation runbook](kubernetes/README.md) only after these checks. At trial end stop the feed and inventory disks, snapshots, any balancers and cluster resources by ID. Scaling to zero leaves worker and storage charges. For authorised teardown use a separate, explicitly reviewed remote destroy plan for only this trial after deciding the fate of both retained disks. The standard workflow rejects deletions. Verify billing and remaining inventory after cleanup. Retain private state history and revoke access. Never delete shared resources to rehearse recovery.
