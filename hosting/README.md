# Private hosting trial

Local preparation for [008C](../docs/working/work-packages/008c-private-cluster.md). Each external change needs Jed’s agreement. [Catalogue is published](../docs/working/work-packages/008c-private-cluster.md#published-catalogue-image) and pinned in [release.json](kubernetes/release.json). No cloud spend or rollout is authorised. Keep credentials, private plans and operator inventory out of commits, Actions logs and artefacts. Never run Terraform locally.

## Try the safeguards offline

From the repository root with Node 26, npm 12 and kubectl 1.36, install the single YAML dependency once. These checks simulate a marker run, storage and encryption, inspect workflow permissions, render the cluster resources with Kustomize and exercise the discovery filters. No kubeconfig needed.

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

Reconcile the registry manifest, its config digest, tested ID and source label. Docker versions may report the config or manifest as the image ID. Record both. Submit the independently verified SHA and digest in [release.json](kubernetes/release.json) as a separate reviewed change. Keep deployed and previous digests pullable. No workflow has cluster credentials.

## Rehearse Spaces before using cloud resources

The [manual workflow](../.github/workflows/infrastructure.yml) exercises only [one built-in marker](marker/main.tf). Every new dispatch changes its input to the numeric Actions run ID from the URL, distinct from the displayed run number. It can write disposable backend and plan objects. **No DOKS apply, destroy, automatic recovery or lock contention workflow exists.** The separate [cluster module](terraform/main.tf) remains validation-only. No HCP workspace or DigitalOcean API token belongs in this rehearsal. Reusing the protected `hcp-plan` and `hcp-apply` environment names preserves the existing controls. Jed can approve his own runs. That separates jobs and credentials, with one person still in control.

### Before the first dispatch

1. Review the [proposal, costs and stop conditions](../docs/working/work-packages/008c-spaces.md). Obtain explicit approval for the two bucket names, monthly exposure, trial end and cleanup. [Spaces Standard](https://docs.digitalocean.com/products/spaces/details/pricing/) starts billing with the first bucket and adds $5/month if the team needs a subscription. Check usage and overages. Stop if the repository, exact main SHA, required jobs, environment rules, release signatures or trusted dependencies are uncertain. This rehearsal still relies on HashiCorp’s CLI. Check [the incident update](https://discuss.hashicorp.com/t/hcsec-2026-64-security-update-regarding-hashicorp-ci-systems-updated-december-17-2026/78844).
2. The storage administrator creates two **new, dedicated** [LON1 Standard buckets](https://docs.digitalocean.com/products/spaces/details/availability/) outside Terraform. Keep listing and objects private, CDN and website off. [Enable versioning](https://docs.digitalocean.com/products/spaces/how-to/enable-versioning/) by API before writing anything. Check anonymous listing and known-object reads (including old versions) are denied on disposable fixtures. Keep all administration out of Actions. No concurrent external writers, automatic deletion policies or other consumers.
3. Create distinct [limited keys](https://docs.digitalocean.com/products/spaces/how-to/manage-access/) for the two jobs and operator. Verify effective rights independently, including blocked state writes by the planner, plan writes by apply, ACL exposure and the ability to read exact versions. Never give CI full access. These permissions apply to whole buckets. Writers may change object ACLs or remove historical versions. Use separate scratch buckets with identical policies for these active tests, or have the administrator purge all test objects, prior versions and delete markers before first use. Any history in the state bucket blocks first use.
4. Generate a random 32-byte [SSE-C](https://developer.hashicorp.com/terraform/language/backend/s3#sse_customer_key) key encoded as standard base64, plus two distinct [age](https://github.com/FiloSottile/age) native key pairs with the same algorithm. Use age 1.4.0 and keep the operator identity off GitHub. Back up keys privately, including old versions needed for recovery. Set only environment secrets as below. Rotate by installing and testing replacements before revoking old credentials. Do not swap an encryption key over existing ciphertext without a tested recovery procedure.

| Secret or permission | `hcp-plan` (also recheck) | `hcp-apply` |
| --- | --- | --- |
| `STATE_BUCKET` and `PLAN_BUCKET` | Dedicated names | Same names |
| `SPACES_KEY_ID` and `SPACES_SECRET_KEY` | State Read, plans Read/Write/Delete | State Read/Write/Delete, plans Read |
| `SPACES_SSE_KEY` | Shared state and lock encryption key | Same key |
| `AGE_REVIEW_RECIPIENT`, `AGE_APPLY_RECIPIENT` | Operator and apply public keys | Omit |
| `AGE_APPLY_IDENTITY` | Omit | Only the single secret identity line for apply |

The operator needs a third Spaces key with Read on **only** the plan bucket. In a private interactive terminal with Node 26, AWS CLI v2 and age 1.4.0, load `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `PLAN_BUCKET` and `AGE_REVIEW_IDENTITY_FILE` (absolute path) from secure storage. No state access, Terraform or apply identity is required on this workstation.

### Plan and approve one marker

1. Verify a successful Check push run for the current main commit. Dispatch **Rehearse private Spaces state** on main with that full lowercase SHA. Select **first use** only for a new state bucket independently confirmed to have no history. Never use it to recover lost state. Decline the first plan request once to check protection. Start a new dispatch after any rejection or cancellation. Re-runs are disabled.
2. Approve `hcp-plan` after checking the source and tools can be trusted with plaintext state. The [tool installer](marker-tools.sh) verifies the Linux CLI ZIP against the [signed 1.17.3 checksums](https://releases.hashicorp.com/terraform/1.17.3/) and age against its [release digest](https://github.com/FiloSottile/age/releases/tag/v1.4.0). GitHub supplies AWS CLI and gh. Keep diagnostics and runner debug off. The [marker driver](marker.js) checks main, successful jobs and versioning. Planning alone runs without a lock because writing the lock would also grant state writes. One workflow holds GitHub concurrency through the entire approval and recheck. Require an unchanged state version and no active lock. A listing that requires pagination stops the rehearsal.
3. Copy the 64-character receipt digest from the same run’s summary and waiting apply job. From a clean checkout of that approved SHA, substitute the numeric Actions run ID from the URL, full commit and digest below. Do not redirect the output, share it or paste it into an issue.

```sh
node hosting/review.js RUN_ID COMMIT_SHA RECEIPT_DIGEST
```

4. The [verifier](review.js) checks the private receipt at `review/RUN_ID/1/receipt.json` and fetches both ciphertexts by version and hash. It decrypts only the report. Check the SHA, run, state bucket and expected version (or verified first absence), one-hour expiry and **exactly one** creation or update of `terraform_data.marker` with this run ID. Refuse any discrepancy. The job binds the approval to the complete receipt. The operator trusts the reviewed planning code for the connection between the binary and the report. The apply job independently regenerates the report from that binary before applying.
5. Approve `hcp-apply` for this receipt only. A fresh runner checks the encrypted plan, settings, main tip, state version and expiry. It applies only those bytes with [locking enabled](https://docs.digitalocean.com/products/spaces/reference/terraform-backend/) and requires both a new state version and a new lock version followed by its delete marker. Approve `hcp-plan` again for the independent recheck. It must read that new version and report no changes. Repeat with first use off to test an update. No log, output or artefact should contain state, reports, private settings or tool diagnostics.

### Stop and reconcile

On failure, freeze dispatches. Inspect the failed job, protected settings, versions and lock privately. Do not rerun with tracing, weaken permissions or force-unlock an active writer. A cancelled runner can leave objects or an abandoned lock. A failed upload can lose the runner’s emergency state. There are no real resources behind this marker. Retire the disposable pair if recovery is uncertain. Never use this workflow to recover or overwrite a real state bucket.

Before considering DOKS, prove contention on separate runners outside normal serialization, rejection of a stale plan, interrupted uploads, independent encrypted backup and remote restoration as a new state version. Check actual SSE-C and limited-key behaviour. Require a blocked second writer and successful reacquisition after release. A lock delete marker is normal after unlock. A current state delete marker stops the workflow, as does lock-only history after an interrupted first write. See the [remaining acceptance tests](../docs/working/work-packages/008c-spaces.md#prove-the-split-before-doks). If read-only first use fails, stop and review a separate locked bootstrap. No automatic fallback.

The storage administrator purges all consumed, rejected and expired review objects, old versions and delete markers within one day, including after cancellation. At the agreed end freeze runs, confirm no live lock, revoke access and inventory objects. With authorisation remove only the two trial buckets after deleting all versions and delete markers. Confirm remaining charges. A subscription continues while any team bucket remains.

## Future cluster gates

Establish the GHCR release and remote infrastructure workflow before any cluster billing. The earlier Spaces-only trial needs its own spending approval. A separate reviewed change would need private provider access, exact plan restrictions, failure recovery and an authorised teardown path before the [operator runbook](kubernetes/README.md) can start. Preserve the [008C criteria](../docs/working/work-packages/008c-private-cluster.md), including image publication and anonymous pull before paying for the cluster, explicit `ha = false`, a verified LON1 patch, fixed worker, network range checks, private inventory review, operator /32 and `skip_kube_config`. No cluster, public route or live discovery is authorised by a successful marker run.
