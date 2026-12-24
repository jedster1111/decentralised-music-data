# 008G1 · Deploy the apps from main

**Can Jed merge a Player change and see it on [the live site](https://music.jedthompson.co.uk/) without publishing an image by hand, copying a digest or running kubectl?** Kubernetes app settings should follow the same route.

**Complete.** Local `codex/008g1-app-delivery` starts at `d6a78c27da973f30c525dcc973600f4a8b688d89` on the planning branch after [008G](008g-player-cutover.md). Jed approved fitting and testing the two controllers on the current worker. Jed then approved publishing through [PR #10](https://github.com/jedster1111/decentralised-music-data/pull/10), merging after both checks and activating Flux after verification.

## What a merge means

Jed chose Flux and independent, automatic releases after **both** [Check jobs](../../../.github/workflows/check.yml) pass for the push to protected `main`. Review public contents before merging. The [release job](../../../.github/workflows/check.yml) replaces the [manual app publisher](https://github.com/jedster1111/decentralised-music-data/blob/196a92676748a00c6ae027ee55db60f1fbfab190/.github/workflows/catalogue.yml) and its approval. Pull requests, other branches, tags and manual checks get no release access. Keep Terraform approvals unchanged.

| Merged change | Expected rollout |
| --- | --- |
| Player code or its memory request | Player only |
| Shared browser image or web server settings | Player and Artist |
| Catalogue code or its allowed browser origin | Catalogue only, keeping the same index |
| Shared code, Lexicons or build inputs used by all three | All three |
| Documentation alone | None |

Automate only three Deployments in `music-data`. Reuse the [player-web](../../../hosting/kubernetes/player/kustomization.yaml), [artist-web](../../../hosting/kubernetes/artist/kustomization.yaml) and [catalogue](../../../hosting/kubernetes/workloads/catalogue/deployment.yaml) definitions for images and non-secret settings like environment variables, probes and resource requests. Services, edge routes, certificates, DNS, network policy, storage, secrets, Tap and the proxy stay with the operator.

**Keep installation separate.** The [private renderer](../../../hosting/kubernetes/render.js) uses private addresses, starts three workloads at zero and selects the Catalogue image for the proxy too. [008E](008e-public-catalogue.md#private-update) left the proxy on its earlier image. Preserve the live claim and pair labels, one Catalogue writer and `Recreate`. Never publish or reapply the whole installation.

## Release path

1. **Actions publishes the tested image.** Reuse [browser](../../../hosting/check-browser.sh) and [Catalogue](../../../hosting/check-image.sh) checks, including layer inspection and Player's cluster build. Verify an anonymous pull from GitHub Container Registry (GHCR). Pin that digest in the app's Deployment. Only the release job gets package write. It needs no cluster, cloud or music credentials.
2. **Actions publishes the Deployment.** Store just that file as a [versioned OCI artefact in GHCR](https://fluxcd.io/flux/cheatsheets/oci-artifacts/). Record commit, image and manifest digests in the run summary. Move the app's release tag only after verification. Use [Actions concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency) and compare with the last promoted revision per app so overlapping pushes cannot drop or reverse a change.
3. **Flux pulls each release.** Install only [source-controller and kustomize-controller](https://fluxcd.io/flux/cmd/flux_install/) from the approved workstation. Use one [OCIRepository](https://fluxcd.io/flux/components/source/ocirepositories/) and [Kustomization](https://fluxcd.io/flux/components/kustomize/kustomizations/) per app. Poll every few minutes, wait for readiness and leave pruning and forced replacement off. This keeps the [firewall](../../../hosting/terraform/main.tf) closed to [shared runner addresses](https://docs.github.com/en/actions/reference/runners/github-hosted-runners#ip-addresses) and avoids a second commit to update image pins.

## Activation criteria

- **Starting point.** At planning time [GitHub main](https://github.com/jedster1111/decentralised-music-data/commit/196a92676748a00c6ae027ee55db60f1fbfab190) lacked the [008F pins](008f-hosted-apps.md#public-rollout) and [008G route](008g-player-cutover.md). Reconcile those with the live release. Agree public destinations and activation with Jed before the first release-producing merge.
- **Capacity.** [008G](008g-player-cutover.md#public-cutover--23-december-2026) left 13m CPU and about 307 MiB of unreserved memory. Upstream [source](https://github.com/fluxcd/source-controller/blob/main/config/manager/deployment.yaml) and [Kustomize](https://github.com/fluxcd/kustomize-controller/blob/main/config/manager/deployment.yaml) request 150m CPU and 128 MiB together. Check the pinned release and actual usage. Adjust requests to fit the existing worker and check the feed under load. The [larger worker estimate](008-hosting.md#what-it-would-cost) takes hosting to $42 before extras, above $40. Stop and discuss if the controllers cannot fit safely.
- **Access.** Anyone who can move the release tag can deploy code. Verify [package writers](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility) are trusted deployers. Use [scoped Flux service accounts](https://fluxcd.io/flux/installation/configuration/multitenancy/) for the existing named Deployments. Keep Flux separate from app pods. [Deployment edits can indirectly expose secrets](https://kubernetes.io/docs/concepts/security/rbac-good-practices/#workload-creation). Check the rendered pod templates preserve existing identities, token restrictions, mounts and isolation. Keep private inputs out of public files and logs.

## Demo and stopping point

1. Bring all three existing apps under Flux. Match each published revision to the ready Flux revision and running image digest. Check both sites' OAuth metadata, [public search](https://catalogue.jedthompson.co.uk/artists?q=tide) and the [private feed](../../../hosting/kubernetes/README.md#reconnect-to-the-running-demo). Confirm the original claims and unchanged proxy, Tap and edge.
2. After Jed merges a small Player change including a harmless setting, verify the served asset and live setting. Record the time to reach London. Artist and Catalogue should keep their pods. Actions reports publication. Check Flux readiness and HTTPS separately for deployment.
3. Have the reviewer check a settings-only change, a shared change and a failed check against the release rules. Replace the [test assuming every release is manual](../../../hosting/workflows.test.js) with coverage of who can publish and when. A red check must leave release tags unchanged. No separate outage rehearsal.

Update the [release guide](../../../hosting/README.md) with how to see what's live, pause Flux before operator maintenance and recover by reverting or fixing the change on `main`. Never restore [unsafe Catalogue versions](008e-public-catalogue.md#private-update). Record evidence, limits and cost here. Leave Pages and the [008H demo](008h-hosted-demo.md) alone.

## Planning evidence

On 23 December 2026 the five hosting workflow tests and offline Kubernetes checks passed. Local Kustomize renders confirmed the two browser digests and the edge's zero-replica installation setting. `npm run check` passed all 295 tests and both default builds with loopback access after three socket tests timed out in the sandbox. These checks cover the existing system. No cluster or registry operations were attempted.

## London preparation and review · 23 December 2026

**Starting point.** GitHub `main` was still `196a926`. The local browser and Catalogue digests matched London. The branch includes the 008F pins and 008G edge route missing on GitHub. All three app-only renders with the existing image and source produced empty server-side diffs after the CPU adjustment. The private installation still starts at zero and owns the Services and claims. We separated its [Catalogue Deployment](../../../hosting/kubernetes/workloads/catalogue/) so a release needs no private inventory.

**Capacity.** The kubelet summary showed Catalogue using 0.4m CPU during live discovery. Jed approved reducing its reservation from 50m to 20m with its 300m limit unchanged. A single replacement reconnected. Both [Flux v2.10.2](https://github.com/fluxcd/flux2/releases/tag/v2.10.2) controllers run on the same worker with 15m CPU and 64 MiB reserved apiece, 300m and 192 MiB limits, one reconciliation worker and no system-critical priority. Reservations reached 907/920m CPU and 1,286/1,465 MiB. During five public and 50 internal lookups, both sites and their OAuth metadata responded correctly. Tap's cursor advanced from 36794172523 to 36794174393. Only Catalogue changed pods. The idle controllers used about 2m CPU and 82 MiB combined. Short samples cannot establish behaviour under sustained contention. No resize, new disks or new load balancer. Estimated fixed cost remains $30/month before tax and usage, within the $40 ceiling.

**Access.** GitHub rules required both Actions jobs on `main` and blocked deletion and force pushes. Jed was the sole listed repository collaborator with write access. All three public GHCR packages inherited permissions and listed only this repository for Actions access. A trusted writer can change what runs. The scoped controller installation omits upstream cluster role bindings. Kustomize first failed watching Secrets and ConfigMaps. Disabling those unused watches allowed its worker to start. Both controllers were denied Secret listing and direct Player patching. Kustomize can impersonate each release account.

**Independent review.** The reviewer reproduced Player and Catalogue settings selection, shared browser and shared code selection, documentation exclusion and the failure gates for both required checks. They checked the pinned CLI's JSON digest and tagging behaviour. They caught a readiness blocker. Flux [follows ReplicaSets](https://github.com/fluxcd/cli-utils/blob/v1.4.0/pkg/kstatus/polling/statusreaders/deployment.go) and [Pods](https://github.com/fluxcd/cli-utils/blob/v1.4.0/pkg/kstatus/polling/statusreaders/pod_controller.go). One shared Role allows listing both in `music-data`, including operator pod specifications. Each account can patch just its named Deployment. The revised 17 resources passed server-side dry run. No separate outage rehearsal.

**Checks.** `npm run check` passed 295 tests and built both apps. All eight hosting tests, offline Kubernetes rendering, Bash syntax, the three local Docker checks and layer inspection passed. The lockfile audit still reported 22 high entries from the [known Zod issue](008a-hosting-review.md#findings-and-retests). No dependencies or image bases changed. [PR checks](https://github.com/jedster1111/decentralised-music-data/actions/runs/51464918030) passed and skipped publication. GitHub squashed `77f943b` into `cc4430c` with the same tree.

## Live activation · 23 December 2026

The [main run](https://github.com/jedster1111/decentralised-music-data/actions/runs/51465183089) passed both checks and all three independent publishers. Anonymous pulls of each promoted tag yielded one `deployment.yaml` identical to the local render with the published image. We enabled [the subscriptions](../../../hosting/kubernetes/flux/apps.yaml) only then. Within 30 seconds both Flux resources per app reported Ready. The following SHA-256 prefixes matched the published and applied revisions and running images at `cc4430c`.

| App | Deployment | Image |
| --- | --- | --- |
| Player | `82902ae5bcd3` | `78a52cd74fa7` |
| Artist | `2318acd58b02` | `b0db1e9390e3` |
| Catalogue | `c7cac1c65512` | `eedffd729422` |

Only the three app pods changed. All three PVC UIDs, proxy, Tap and edge pod UIDs stayed the same. Player’s release account could patch Player and was denied Artist patching and Secret listing. Worker usage sampled during the rollout reached 555m CPU and 1,192 MiB working memory. Both controller pods stayed ready. The independent reviewer checked the final permissions, matching local and merged trees and all five successful Actions jobs. They found no remaining initial rollout blocker. Both sites and referenced scripts returned 200 and their OAuth metadata matched the local builds. Public search found The Tide Tables by the expected DID. The private feed reconnected and the cursor advanced from 36794489770 to 36794509728 across activation. [Check or pause a release](../../../hosting/README.md#see-whats-live).

## Player-only proof · 24 December 2026

**Try it.** Open [Player](https://music.jedthompson.co.uk/), choose **Open public library** and expand **Artist catalogue**. The empty artist field suggests **Try tide**. Type **tide** and choose **Search Catalogue**. The signed-out browser returned The Tide Tables with the expected publisher DID.

Jed approved a second checked merge. Local `codex/008g1-player-proof` from `cc4430cc35d5fbf8c2a1123a0acd87167580e4c5` changed only the search placeholder and Player's readiness timeout. The independent reviewer verified that each file alone and both together select just Player. [PR #11](https://github.com/jedster1111/decentralised-music-data/pull/11) passed [both checks](https://github.com/jedster1111/decentralised-music-data/actions/runs/51468192887) and skipped publication. GitHub squashed `468c1f6` into `405e4e6` with an identical tree. The local package branch includes that change as `7c6511d`.

| UTC | Observation |
| --- | --- |
| 23 Dec 23:58:27 | Merge to protected `main`. The old bundle was `index-OeW90oCW.js` and the timeout was one second. |
| 23 Dec 23:59:51 | After both checks, [Actions](https://github.com/jedster1111/decentralised-music-data/actions/runs/51468493797) compared Artist and Catalogue to `cc4430c` and skipped their builds and pushes. |
| 24 Dec 00:00:21 | Actions promoted Player's verified Deployment. |
| 24 Dec 00:00:33 | New Player pod Ready with a two-second timeout, **126 seconds after merge**. Flux polled normally. No manual release or rollout. |

The new script `index-B0qd7tDK.js` matched the local cluster build filename and included the hint. Both sites served matching OAuth metadata. The public Deployment matched the local render. Flux reported Ready at `78fc6449d746` and the running image matched `24455245ccfb` (SHA-256 prefixes). Only Player's pod UID changed. Artist and Catalogue retained their revisions, pod UIDs and zero restarts. The three PVCs, edge, proxy and Tap kept their identities. The private feed stayed connected across samples and its cursor advanced from 36794933549 to 36794997815.

**Review and limits.** The reviewer confirmed the rollout evidence with no blockers. Local checks passed all 295 project tests, both builds, eight hosting tests and Kubernetes rendering. We reviewed failed-check gating and shared-file selection offline. We did not deliberately break `main` or time a shared release. One rollout gives no latency guarantee. Keep the selection paths in sync with new build dependencies. At the first check after midnight the team transfer report still showed 0.18 of 500 GB with a 23 December update. Recheck after the [daily refresh](008e-public-catalogue.md#cost-and-follow-up).
