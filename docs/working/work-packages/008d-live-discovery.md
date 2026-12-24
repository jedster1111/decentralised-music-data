# 008D · Measure Tap and recover a missed edit

**Skipped after [008C](008c-private-cluster.md).** Jed moved on to [008E](008e-public-catalogue.md). The hour and recovery drills below did not run. Use [008H](008h-hosted-demo.md) to observe traffic with the hosted apps.

**Demo.** With both browser apps closed, find The Tide Tables through the private cluster. Show Jed what a day of continuous discovery is likely to cost and what happens to an artist's edit while Tap is down. Keep the public edge closed.

## Measure the running pair

Count retained profiles including inactive accounts, live editions per publisher and [422 responses](../../../apps/catalogue/api.md#limits-per-request). At 513 profile candidates **every name search fails**. Measure headroom for this limit independently of CPU and storage.

- Use [007D discovery](007d-discover-publishers.md) on empty state, with no configured DID or registration call. Time the first complete release. Compare all three test publisher collections against paginated public PDS reads by full URI, CID and value. Report other publishers separately. This checks one known publisher, never network completeness.
- Separate backfill from **at least 60 continuous minutes** of steady operation. Record UTC start and end, at least twelve evenly spaced samples, node allocatable resources, per-workload CPU and memory, restarts, both disk sizes and growth, queue depth and relay cursor progress. Include system pods. Note any gaps or counter resets.
- Record received and sent **bytes separately** on the public interface. Use pod counters to attribute traffic, without adding the same packets twice. Report mean and peak interval rates. Estimate 30-day GiB for each direction with `bytes / elapsed_seconds × 2,592,000 / 2^30`. Compare with the [007A sample](007a-observe-tap.md#live-checks--23-december-2026) and [provider metering](https://docs.digitalocean.com/platform/billing/bandwidth/). Mark delayed billing figures pending. Include remaining team allowance and expected API and frontend egress in the forecast.

## Recovery drills

The lead uses [local Artist](../../../README.md#run-player-and-artist) and the verified test publisher. Record the initial title and CID before each drill. Verify and restore each temporary edit directly on the PDS, even if a drill fails.

| Interruption | Evidence required |
| --- | --- |
| Catalogue stopped, Tap running | A new version queues, then appears at the original URI once after restart. |
| Tap stopped for two minutes | Edit while offline. Restart with both original volumes. Observe whether replay delivers the missing CID and the queue drains. A later live edit alone cannot pass this check. |
| Loss of a member of the pair | Isolate the old pair intact. Rebuild with two fresh stores and no overlapping active feed. Compare the rebuilt index with the PDS and check SQLite integrity. Never combine old and new stores. |

**Proposed pass criteria.** Time each drill. The two restart cases should converge within five minutes of restart and a fresh rebuild within fifteen. Require exact final agreement, no duplicate live writers, no unexplained restarts and no growing backlog. If replay misses a change, demonstrate detection and repair and report the miss separately. Resolve silent staleness before launch.

**Sizing decision.** Check both [resource requests for scheduling](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/) and peak usage against actual allocatable capacity. Include the edge, both static sites and any extra pods during a rollout. Aim to keep at least 20% of allocatable memory free, no sustained CPU saturation and at least 30 days of disk headroom at observed growth. If these fail, document the constraint and repeat on a justified size within [Jed’s budget](008-hosting.md#what-it-would-cost). Recheck during the [008G rollout](008g-player-cutover.md) and the full day in 008H. A short run cannot establish a monthly bill.

**Reviewer challenge and handoff.** Recompute the bill from the counters, distinguish replay from rebuild and confirm restored values independently. Report go, resize or hold to [008E](008e-public-catalogue.md). Include the running costs and next observation time.
