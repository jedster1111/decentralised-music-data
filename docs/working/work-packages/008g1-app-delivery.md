# 008G1 · Deploy the apps from main

**Can Jed merge a Player change and see it on [the live site](https://music.jedthompson.co.uk/) without publishing an image by hand, copying a digest or running kubectl?** Kubernetes app settings should follow the same route.

**Agreed scope, planning only.** Local `codex/008g1-app-delivery-plan` starts at `70b7b28be6cd3d913bdd34f94ac65b731e75bab0` after [008G](008g-player-cutover.md). Record the implementation branch and base here under the [008 instructions](008-hosting.md#how-to-run-a-package). This plan authorises no push, publication, deployment or spend.

## What a merge means

Jed chose Flux and independent, automatic releases after **both** [Check jobs](../../../.github/workflows/check.yml) pass for the push to protected `main`. Review public contents before merging. Replace the [manual app publisher](../../../.github/workflows/catalogue.yml) and its approval. Pull requests, other branches, tags and manual checks get no release access. Keep Terraform approvals unchanged.

| Merged change | Expected rollout |
| --- | --- |
| Player code or its memory request | Player only |
| Shared browser image or web server settings | Player and Artist |
| Catalogue code or its allowed browser origin | Catalogue only, keeping the same index |
| Shared code, Lexicons or build inputs used by all three | All three |
| Documentation alone | None |

Automate only three Deployments in `music-data`. Reuse the [player-web](../../../hosting/kubernetes/player/kustomization.yaml), [artist-web](../../../hosting/kubernetes/artist/kustomization.yaml) and [catalogue](../../../hosting/kubernetes/workloads/catalogue.yaml) definitions for images and non-secret settings like environment variables, probes and resource requests. Services, edge routes, certificates, DNS, network policy, storage, secrets, Tap and the proxy stay with the operator.

**Keep installation separate.** The [private renderer](../../../hosting/kubernetes/render.js) uses private addresses, starts three workloads at zero and selects the Catalogue image for the proxy too. [008E](008e-public-catalogue.md#private-update) left the proxy on its earlier image. Preserve the live claim and pair labels, one Catalogue writer and `Recreate`. Never publish or reapply the whole installation.

## Proposed release path

1. **Actions publishes the tested image.** Reuse [browser](../../../hosting/check-browser.sh) and [Catalogue](../../../hosting/check-image.sh) checks, including layer inspection and Player's cluster build. Verify an anonymous pull from GitHub Container Registry (GHCR). Pin that digest in the app's Deployment. Only the release job gets package write. It needs no cluster, cloud or music credentials.
2. **Actions publishes the Deployment.** Store just that file as a [versioned OCI artefact in GHCR](https://fluxcd.io/flux/cheatsheets/oci-artifacts/). Record commit, image and manifest digests in the run summary. Move the app's release tag only after verification. Use [Actions concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency) and compare with the last promoted revision per app so overlapping pushes cannot drop or reverse a change.
3. **Flux pulls each release.** Install only [source-controller and kustomize-controller](https://fluxcd.io/flux/cmd/flux_install/) from the approved workstation. Use one [OCIRepository](https://fluxcd.io/flux/components/source/ocirepositories/) and [Kustomization](https://fluxcd.io/flux/components/kustomize/kustomizations/) per app. Poll every few minutes, wait for readiness and leave pruning and forced replacement off. This keeps the [firewall](../../../hosting/terraform/main.tf) closed to [shared runner addresses](https://docs.github.com/en/actions/reference/runners/github-hosted-runners#ip-addresses) and avoids a second commit to update image pins.

## Before switching on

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
