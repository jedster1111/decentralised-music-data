# 008C · Rehearse GitHub Actions and DigitalOcean Spaces

**Update after Jed clarified the prototype risk tolerance.** The standalone two-hour trial below was an earlier proposal. Follow the [current 008C handoff](008c-private-cluster.md#remote-checks-still-required) to verify the backend during deployment. Preserve credential isolation and private review. No paid work is authorised.

**Approval tested. Storage unproven.** The [manual workflow](../../../.github/workflows/infrastructure.yml) can change one [built-in marker](../../../hosting/marker/main.tf) containing the GitHub run ID. It never loads the cluster configuration. The [deliberate rejection](008c-private-cluster.md#verification-after-merge) stopped the first run before a runner started. The [operator guide](../../../hosting/README.md) covers the offline checks and the prerequisites for a live test. No HCP setup, existing state to migrate or authorised storage spend.

**What Jed would do.** Select a reviewed commit in GitHub Actions and approve planning. Open the private report and check the run ID, revision, state version and single marker change. Approve or reject that saved plan in GitHub. After an approved change, a fresh check for the same run should show no further changes. Terraform runs on GitHub. The public log shows safe identifiers and the approval result. The plan files stay private.

This removes the HCP service dependency. We still rely on HashiCorp’s CLI. Review [the incident update](https://discuss.hashicorp.com/t/hcsec-2026-64-security-update-regarding-hashicorp-ci-systems-updated-december-17-2026/78844), verify release signatures and independently check the DigitalOcean provider lock.

## Cost and responsibility

[Spaces Standard](https://docs.digitalocean.com/products/spaces/details/pricing/) adds $5/month for the first subscription, shared across buckets with 250 GiB storage and 1,024 GiB outbound. Billing starts with the first bucket, prorated hourly on deleting the last. Check existing team usage first. [Standard public Actions runners](https://docs.github.com/en/billing/concepts/product-billing/github-actions) are free.

| Monthly USD at [008 rates](008-hosting.md#what-it-would-cost) | Existing allowance covers usage | New subscription |
| --- | ---: | ---: |
| Private worker and two disks | 12.90 | 17.90 |
| Later with edge and apps | 25 | 30 |
| Later with larger worker | 37 | 42 |

A new subscription exceeds the eventual $25 target. **Hold the $42 option** above Jed’s $40 ceiling. Include tax, overages, independent backups and retention after teardown. Agree the first paid test’s duration, limit and cleanup before creating buckets. We own key rotation, private review, locking tests and recovery.

### Read-only check on 23 December

The control panel offered [London](https://docs.digitalocean.com/products/spaces/details/availability/) for Standard storage and quoted a new subscription at $5/month or $0.007/hour. Budget for the new subscription column. [The published limits](https://docs.digitalocean.com/products/spaces/details/limits/) allow up to 100 buckets and 200 keys per account. The team limits page did not show a separate bucket quota. We did not reserve capacity or change the account.

**Proposed first test, pending approval.** Allow two hours for two dedicated Standard buckets and a disposable marker only. At the displayed rate the base estimate is $0.014 before rounding, tax or overages. This is an estimate with no automatic cap. Confirm the names, operator, credential handling, maximum spend and stop time before starting. Prepare the private review setup before creating any buckets. Aim to complete one reviewed creation, a fresh empty recheck and one reviewed update. Reserve time for cleanup. If an access check fails, stop instead of widening permissions.

Revoke the trial keys, remove any trial secrets and confirm [deletion of the two authorised buckets](https://docs.digitalocean.com/products/spaces/how-to/destroy/) after accounting for versions and delete markers. Check for residual billing. Pending deletion does not incur Standard storage charges. Another active bucket keeps the subscription open. Report any delay and do not extend the test without agreement. Competing writers, interrupted uploads and recovery remain separate checks before DOKS.

## Bootstrap and access

An administrator creates two dedicated [LON1](https://docs.digitalocean.com/products/spaces/details/availability/) buckets outside the module. Keep listing and object ACLs private, CDN and website off. [Enable versioning by API](https://docs.digitalocean.com/products/spaces/how-to/enable-versioning/) before first writes. Verify anonymous denial including known keys and older versions. Keep bucket administration and encrypted recovery copies outside CI.

Use [DigitalOcean’s S3 settings](https://docs.digitalocean.com/products/spaces/reference/terraform-backend/) with the regional HTTPS endpoint, compatibility flags, one fixed default-workspace state key and `use_lockfile = true`. Require `encrypt = true` and [AWS_SSE_CUSTOMER_KEY](https://developer.hashicorp.com/terraform/language/backend/s3#sse_customer_key) for state and lock. [Spaces supports SSE-C](https://docs.digitalocean.com/products/spaces/reference/s3-compatibility/). Prove interoperability including contention and old-version reads. Back up historical keys separately.

| Protected job | State bucket | Plan bucket | [Expiring DigitalOcean API token](https://docs.digitalocean.com/reference/api/create-personal-access-token/) |
| --- | --- | --- | --- |
| Plan and fresh recheck | Read | Read/Write/Delete | Required VPC and cluster reads |
| Apply | Read/Write/Delete | Read | Same team, required reads and approved creation or updates |

**Only the two bucket columns apply to the marker.** The token column describes possible later cluster access. Use distinct [limited keys](https://docs.digitalocean.com/products/spaces/how-to/manage-access/). They work per bucket and exclude bucket policies. [Object writers can change ACLs](https://docs.digitalocean.com/reference/api/spaces/). Test version deletion privileges. Versioning alone cannot guarantee recovery. Exclude provider deletion, kubeconfig downloads and unrelated scopes. Rotate, verify replacements and revoke old keys.

## Prove the split before DOKS

A [lock requires write and delete](https://developer.hashicorp.com/terraform/language/backend/s3#permissions-required) beside state. Test [`plan -lock=false`](https://developer.hashicorp.com/terraform/cli/commands/plan#lock-false) **only** inside one serialized workflow spanning approval through recheck, with no other writers. Require absent lock and identical state version before and after planning. Allow missing state only on verified first use with empty version history. Stop on a current state delete marker or any ambiguity. A lock delete marker normally means the lock was released. Prove reacquisition, then prune old lock versions separately from state.

[Terraform 1.17.3](https://github.com/hashicorp/terraform/blob/v1.17.3/internal/backend/remote-state/s3/backend_state.go) includes the default workspace even before first write. Prove init and plan there with denied writes. If an initial object is necessary, separately approve a locked remote bootstrap using only a retained built-in `terraform_data` marker and no provider credentials. Never initialise local state or widen planner rights. If locked planning is essential, hold for a backend with separate lock permissions.

On disposable buckets prove limited keys can inspect and retrieve exact versions. Test simultaneous locked applies on separate runners against one harmless state, outside normal workflow serialization. Require one holder, blocked contender, release, retry and stale-plan rejection. [Lock diagnostics in 1.17.3](https://github.com/hashicorp/terraform/blob/v1.17.3/internal/backend/remote-state/s3/client.go#L676-L687) omit SSE-C headers on contention. Expect possible failure without holder details. Inspect the lock privately with its key. Exercise interruption, rejected approval, wrong key, tampered files and recovery. **Stop** on failure, concurrent external writers or unacceptable trust in planning code with plaintext state.

## Approval requirements for a later cluster workflow

1. Preserve the [rehearsal workflow](../../../.github/workflows/infrastructure.yml) controls. Keep secret-free PR checks, pinned actions, one reviewed current main SHA and first dispatch attempt. Recheck both required CI jobs and scrutinise every privileged script and dependency before approval. The protected GitHub environments retain the names `hcp-plan` and `hcp-apply`. They have no link to HCP. Jed approves each job, including his own runs. This separates credentials and timing. One person still controls both.
2. Use protected environment secrets for credentials, operator IP and private settings. Supply credentials through environment variables only. Exclude them from backend arguments, plan inputs and files. Disable wrappers, tracing, debug and shared caches. Capture both output streams privately, including init, errors and crashes. [Masking can fail](https://docs.github.com/en/actions/reference/security/secure-use). Never expose raw outputs, signed URLs or state through public logs, summaries or [downloadable artefacts](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts). Test failure paths with synthetic markers.
3. Save one [binary plan](https://developer.hashicorp.com/terraform/tutorials/automation/automate-terraform#plan-and-apply-on-different-machines). Render its full review privately with `terraform show`. Bind both SHA-256 digests, state version or verified first absence, settings, SHA, run ID, attempt and one-hour deadline in a manifest. [Encrypt](https://github.com/FiloSottile/age) review and manifest to Jed and apply, binary to apply alone. Store under unique versioned keys. Put exact version IDs and ciphertext hashes in a private receipt at a known path per run ID and attempt. Pass its SHA-256 digest directly between jobs. Show only that digest and safe run identifiers publicly.
4. Jed downloads the receipt with read-only access, verifies its digest against the waiting job and checks those exact object versions and hashes. Decrypt the review and manifest without Terraform. Check the digest, revision, run and deadline. Check HA off, one worker, firewall, skipped credentials, changes and authorised cost. Reject unexpected actions. Approve only the matching waiting job.
5. On a fresh runner reproduce the pinned toolchain, absolute path and locked dependencies. Recheck main, team, settings, expiry, state version, receipt digest and file hashes. Regenerate the review from the verified binary and require equality. Recheck live inventory against the reviewed inputs. A saved plan cannot rule out external drift. Reject drift or doubt. Apply only that binary with locking. Never replan under approval. Require an empty fresh read-only plan.

## Recovery and expiry

Freeze jobs, verify no active writer, preserve evidence and reconcile provider inventory. Clear only a proven abandoned lock by ID. Use a protected remote recovery job to restore a verified state version as a new current version, never a lock. Keep state off Jed’s workstation. Prove readback and review a fresh plan before proceeding. A failed state upload may leave changes running. Secure any emergency state file in encrypted private recovery storage before runner exit. If lost, reconcile and import missing resources through reviewed remote operations before retrying.

Assign the operator to purge expired, rejected and consumed plans including historical versions and delete markers within a day. Verify cleanup after cancellations. Retain state through separately approved teardown and reconciliation. Require a separately scoped temporary deletion token and the same plan review for destruction. Revoke credentials. After approved retention, empty all versions and delete only trial buckets. Confirm remaining subscription charges.

## Review and next decision

The 008C lead and independent reviewer checked the design on 23 December 2026. They identified the limits of bucket-wide permissions, the first state write and the need to prove lock behaviour with encryption enabled. None of those behaviours has been verified on Spaces.

The [local checks and remote validation](008c-private-cluster.md#spaces-rehearsal) passed. A live storage trial needs separate approval. Keep the Kubernetes cluster out of that first trial.
