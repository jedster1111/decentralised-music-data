# 008C · Private Terraform state on DigitalOcean Spaces

**Current setup.** [Create London cluster](../../../.github/workflows/infrastructure.yml) runs Terraform in GitHub Actions. The [operator guide](../../../hosting/README.md#deploy-the-london-cluster) covers approval, failure and cleanup. The [two buckets](008c-private-cluster.md#london-cluster) hold state and saved plans separately. [Run 4](008c-private-cluster.md#terraform-cli) created a VPC and wrote state before the job failed. Continue from that backend.

## Read-only check on 23 December

DigitalOcean offered [London](https://docs.digitalocean.com/products/spaces/details/availability/) Standard storage and quoted $5/month or $0.007/hour. There were no existing buckets. The team limits page did not show a separate bucket quota. [Standard pricing](https://docs.digitalocean.com/products/spaces/details/pricing/) covers both buckets under one subscription. Charges start with the first and continue until the last is deleted.

The signed-in cluster form offered `1.36.6-do.4` in LON1 with a Basic Regular SSD worker at $12/month or $0.018/hour for 1 vCPU and 2 GiB RAM. A default London VPC already exists. Leave it untouched. The first VPC in a region [becomes the default and cannot be deleted](https://docs.digitalocean.com/products/networking/vpc/reference/api/vpcs/). Capacity was not reserved. Check again before approval. The form initially selected three $24 nodes and [a $40 high availability control plane](https://docs.digitalocean.com/products/kubernetes/details/pricing/). Check for one small worker and explicit `ha = false` in the reviewed plan.

Keep the London cluster running. [008D](008d-live-discovery.md) uses the same cluster for live discovery. The worker, [9 GiB of retained disks](https://docs.digitalocean.com/products/volumes/details/pricing/) and two buckets come to **$17.90/month** before tax and usage. The [eventual edge and apps](008-hosting.md#what-it-would-cost) would bring that to about $30, or $42 with a larger worker. Hold the larger option above the $40 ceiling.

The team now has a [product spend alert](https://docs.digitalocean.com/platform/billing/spend-alerts/) for Kubernetes, data transfer, Spaces and volumes. It covers other usage in those categories too. Check incremental cost separately because alerts cannot cap spending.

## Access and approval

- Keep the two dedicated buckets private in LON1. The administrator [enables versioning](https://docs.digitalocean.com/products/spaces/how-to/enable-versioning/) outside GitHub. That operation requires [bucket administration](https://docs.digitalocean.com/reference/api/spaces/). Use distinct [limited keys](https://docs.digitalocean.com/products/spaces/how-to/manage-access/) for planning and apply. Writers can change object ACLs and may remove old versions. Keep encryption keys and recovery material separately.
- The `hcp-plan` key reads state and writes plans. The `hcp-apply` key reads plans and writes state. Only the apply job has [resource creation permissions](https://docs.digitalocean.com/reference/api/scopes/kubernetes/create/). Both jobs run trusted code with access to private data.
- Review the resource changes in the GitHub summary. Anyone with read access to the plan bucket can read the [saved plan](https://developer.hashicorp.com/terraform/cli/commands/plan). The apply job checks its SHA-256 digest before handing it to Terraform.

## State and locking

The [Spaces backend](https://docs.digitalocean.com/products/spaces/reference/terraform-backend/) uses a fixed key, [SSE-C](https://docs.digitalocean.com/products/spaces/reference/s3-compatibility/) and a lock file. The planning job cannot write that lock. Use [unlocked planning](https://developer.hashicorp.com/terraform/cli/commands/plan#lock-false) only while GitHub serialises the entire workflow and there are no other writers. Apply uses Terraform’s default locking.

After a failure, check the real resources and charges, then [review a fresh plan](../../../hosting/README.md#stop-and-reconcile). Keep the existing backend and recovery key.
