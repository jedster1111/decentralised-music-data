# Deploy the London cluster

The [GitHub Actions workflow](../../.github/workflows/infrastructure.yml) runs the Terraform CLI against the [London configuration](../../hosting/terraform/main.tf). Use the same workflow for an initial deployment and a partial apply. Keep the existing state, including its encryption key. Keep Terraform off the workstation.

## Access

The `hcp-plan` and `hcp-apply` names refer to protected GitHub environments. Check token expiry and access before dispatch. The two private, versioned Spaces buckets for state and plans already exist in **Decentralised Music Data**. Leave public listing, CDN and website hosting off. Keep the same [SSE-C key](https://developer.hashicorp.com/terraform/language/backend/s3#sse_customer_key) in both environments and keep a recovery copy. Never rerun setup to replace that key.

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

## Plan, approve and recheck

1. After the checks on `main` pass, dispatch **Create London cluster** with that commit SHA. Approve `hcp-plan`. Terraform reads the remote state and saves the proposed plan privately.
2. Review the **plan summary** on the GitHub run against [the intended resources](../../hosting/terraform/main.tf) and [budget](../hosting.md#what-keeps-costing-money). The current configuration uses one 1 vCPU / 2 GiB London worker, HA and autoscaling off, and a control plane restricted to the operator’s IP. Approve only agreed changes. If the operator IP or settings changed since planning, reject the pending apply and start a new plan.
3. Approve `hcp-apply` on the same run. After verifying the saved file’s checksum, the job uses the apply token to check the active [account and team](https://docs.digitalocean.com/reference/api/reference/account/) and [list clusters](https://docs.digitalocean.com/reference/api/reference/kubernetes/). If both reads pass, it runs [Terraform apply](https://developer.hashicorp.com/terraform/cli/commands/apply) with locking and follows it with a new plan. Expect no remaining changes.
4. On first creation, [move the cluster](https://docs.digitalocean.com/products/projects/how-to/move-resources/) to **Decentralised Music Data** in the control panel. VPCs [remain team-wide](https://docs.digitalocean.com/products/projects/details/features/). Use the [Kubernetes guide](../../hosting/kubernetes/README.md) for the initial workload installation. Use the [app release guide](../../hosting/README.md) for subsequent releases.

The summary and logs are public. Keep raw Terraform output, addresses and credentials private. Anyone with read access to the plan bucket can read the [saved binary](https://developer.hashicorp.com/terraform/cli/commands/plan). State and the lock use SSE-C. The plan job has read-only state access, so it runs with `-lock=false`. Keep GitHub Actions as the only writer and all runs in the same concurrency group.

**After a run**, check for a saved plan even if the run failed or was rejected. The workflow leaves it in private storage. Have the administrator purge consumed, expired or rejected plans within one day, including versions and delete markers. Keep pending plans, state, locks and recovery keys intact.

## Stop and reconcile

**If DigitalOcean rejects a request**, check which operation failed. Planning uses a different token.

- If the account check fails, verify the apply token and expected team in `hcp-apply`.
- If the account passes but the cluster list fails, check Kubernetes read access for that token.
- If both reads pass and creation returns 401, check the apply token’s create scopes, including `tag:create`. If they match, ask DigitalOcean to trace the failed request before widening access.

If apply fails, check DigitalOcean for resources and charges. Fix the cause and start a new plan against the same backend. Terraform normally records completed changes before exiting. If the plan conflicts with the actual resources, check state and lock history before proceeding. Never replay an old plan, reset state or bypass a lock. Rebuild dedicated infrastructure when simpler and within scope. Leave the default network and other services alone.

If the operator IP changes, verify the new address and update both environments. Keep access restricted to a single approved /32. Changes that need additional API permissions require a separate decision.

## Separately authorised cleanup

1. Stop runs and confirm no active writer. Reconcile the team and resource IDs against before/after inventory. Freeze workload changes. Account for any retained disks, snapshots and external services separately. Stop on uncertain ownership or shared dependencies.
2. With explicit cleanup approval, the administrator uses the DigitalOcean control panel to delete only the verified `music-data` cluster. Avoid bulk deletion of associated resources. Confirm its worker is gone. Check the `music-data` VPC ID and membership again and remove only that empty, non-default VPC. Do not alter the existing default. Check for residual workers, volumes, load balancers, addresses, snapshots and charges. Reconcile any partial creation the same way before rebuilding.
3. Remove deployment secrets and revoke deployment keys and tokens. Follow the [plan retention rule](#plan-approve-and-recheck). After agreed retention and reconciliation, empty and delete only the approved deployment buckets, including version histories. Verify billing after teardown. Any remaining team bucket keeps the subscription open. A rebuild requires fresh approval and empty dedicated state.
