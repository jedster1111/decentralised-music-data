# Release Player, Artist or Catalogue

Use this guide to review what a merge will publish, verify the running version or recover from a bad release. For the overall design see [Hosting and deployment](../hosting.md).

[Verify a release](#see-whats-live) · [Recovery](#pause-or-recover) · [Image checks](#test-the-catalogue-image) · [Browser images](#browser-images) · [First Flux installation](#install-flux-once)

## Before merging

[Check](../../.github/workflows/check.yml) runs on pushes, pull requests and manual checks. Only a push to protected `main` in this repository can publish Player, Artist or Catalogue, after `check` and `validate` both succeed. Keep repository and package write access restricted to trusted deployers. A writer can change the workflow or point Flux at a different pod template, including one that mounts private data.

Keep untrusted contributions on forks with read-only tokens and no secrets. Require both jobs on `main` and prevent force pushes and deletion. Review workflow edits, release inputs, dependencies and public layer contents. Check [package access](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility), including every linked repository. Restrict the [Terraform environments](infrastructure.md#access) to `main`, require manual approval without bypass and verify the reviewed SHA before approving. Never rerun old deployment workflows.

Each app compares its last promoted commit with the checked revision. [Release inputs](../../hosting/select-release.js) include the examples below. Update the list and its tests when adding a build input.

| Change | Apps |
| --- | --- |
| [Player](../../apps/player/) or [Player overlay](../../hosting/kubernetes/player/) | Player |
| [Artist](../../apps/artist/) or [Artist overlay](../../hosting/kubernetes/artist/) | Artist |
| [Web template](../../hosting/kubernetes/browser/), browser image or Caddyfile | Both browsers |
| [Catalogue](../../apps/catalogue/) or its [Deployment](../../hosting/kubernetes/workloads/catalogue/) | Catalogue |
| Shared code, Lexicons, root packages or [release renderer](../../hosting/kubernetes/deployment.js) | All three |
| Documentation alone, operator networking or Terraform | None |

Each selected app rebuilds even for a settings change. The workflow tests the exact image. The [publisher](../../hosting/publish.sh) verifies its digest anonymously, then publishes **one Deployment** alongside it at `ghcr.io/jedster1111/decentralised-music-data/<app>`. The image tag is the commit SHA. The Deployment tag is `deployment-<sha>`. Only after anonymous retrieval and comparison can the `deployment` tag move. Public packages can be copied immediately. Never include credentials, private inventory, logs or databases.

The first release creates all three tags. Later releases queue independently per app. A newer push can supersede an older run. A failed check moves no tags. The next green push picks up any outstanding changes, even if that push only edits documentation. A failed publication can leave versioned files behind. Check the app summary and retry the failed job on current `main` or merge a fix. Never rerun an old manual publisher.

## See what's live

The [Actions summary](https://github.com/jedster1111/decentralised-music-data/actions/workflows/check.yml) gives the source SHA, image and Deployment digests. From the [approved workstation](../../hosting/kubernetes/README.md#reconnect-to-the-running-demo), check the running version in the cluster.

```sh
kubectl -n flux-system get ocirepositories,kustomizations
kubectl -n music-data get deploy,pvc
kubectl -n music-data get pods -o custom-columns='NAME:.metadata.name,IMAGE:.status.containerStatuses[*].imageID'
```

Allow a few minutes. For each affected app, both Flux resources should be Ready. Match the Deployment digest to the OCIRepository's `status.artifact.revision` and Kustomization's `status.lastAppliedRevision`. Match the app image digest to its running pod. Check the changed asset on [Player](https://music.jedthompson.co.uk/) or [Artist](https://artist.jedthompson.co.uk/), the site's `/client-metadata.json`, [artist search](https://catalogue.jedthompson.co.uk/artists?q=tide) and the [private feed](../../hosting/kubernetes/README.md#reconnect-to-the-running-demo). A ready Catalogue can still be serving a stale index.

## Pause or recover

**Pause before maintenance.** Flux can undo manual edits. Run `flux suspend kustomization catalogue -n flux-system` (or substitute `artist` or `player`). Check suspension and let any in-flight rollout finish. Publishing continues during suspension.

**Before resuming**, verify capacity and the latest promoted Deployment. For Catalogue, check that its claim matches the intended Tap and Catalogue pair. For replacement disks, complete the [pair checks](discovery.md#replace-a-storage-pair) first. Stop if either identity is uncertain. Once verified, resume with `flux resume kustomization catalogue -n flux-system`. Check the [running release](#see-whats-live) again.

For a bad release, revert or fix the affected inputs on `main`, check publication, then verify readiness and HTTPS again. Keep previous good digests. Never restore a Catalogue build predating the [active publisher checks](../../apps/catalogue/api.md#requests). Never start a second writer, force a replacement or reapply the private installation to roll out an app.

## Test the Catalogue image

[Run the offline checks](../../hosting/README.md#try-the-safeguards-offline) to inspect workflow permissions, render the cluster resources with Kustomize and exercise the discovery filters. GitHub runs Terraform.

For the Catalogue image test at the root of a clean checkout with Docker, Bash and tar, use a new temporary directory. The build needs public package access. The container tests disable networking. The directory holds the image archive and extracted layers and can be removed afterwards.

```sh
RUNNER_TEMP="$(mktemp -d)" GITHUB_SHA="$(git rev-parse HEAD)" bash hosting/check-image.sh catalogue-check
```

## Browser images

In a clean checkout at the repository root after `npm ci` and `npm run generate`, use Bash with Docker, curl and tar. These checks replace the local `dist/` for each app.

```sh
export GITHUB_SHA="$(git rev-parse HEAD)"
for app in artist player; do
  RUNNER_TEMP="$(mktemp -d)" bash hosting/check-browser.sh "$app" "$app-check" || exit 1
done
kubectl kustomize hosting/kubernetes/artist
kubectl kustomize hosting/kubernetes/player
kubectl kustomize hosting/kubernetes/edge
```

[The image check](../../hosting/check-browser.sh) builds Player with `--mode cluster` for the [fixed public API](../running-catalogue.md#browse-in-player). Each image serves just its own files on port 8080. To try Artist at its loopback sign-in origin, stop any local dev server and run `docker run --rm --read-only --cap-drop ALL -p 127.0.0.1:5180:8080 artist-check`. For Player use `5174` and `player-check`. The public API denies browser reads from loopback. The library and direct playback work independently.

The [Artist](../../hosting/kubernetes/artist/kustomization.yaml) and [Player](../../hosting/kubernetes/player/kustomization.yaml) pins are installation baselines. Routine releases substitute the published digest. Keep Service selectors and [edge isolation](../../hosting/kubernetes/edge/README.md) in sync when changing the installation.

## Install Flux once

First check that the [private services](discovery.md) and [browser Deployments and Services](../../hosting/kubernetes/edge/README.md#first-installation) exist. Each release contains only a Deployment. Check the promoted Catalogue claim against the installed pair before activation.

Use the verified [Flux v2.10.2 CLI](https://github.com/fluxcd/flux2/releases/tag/v2.10.2), kubectl 1.36 and the [hosting dependency](../../hosting/README.md#try-the-safeguards-offline). Confirm capacity first. From PowerShell 7 at the repository root with the kubeconfig for the London cluster, set `$work` to a private directory outside the checkout. Inspect the rendered file before applying it.

```powershell
node hosting/kubernetes/flux/controllers.js > "$work/controllers.yaml"
kubectl apply --server-side -f "$work/controllers.yaml"
kubectl -n flux-system get deployments
```

The [renderer](../../hosting/kubernetes/flux/controllers.js) drops upstream cluster-wide bindings, pins both controllers and confines watches to `flux-system`. Keep Secrets out of that namespace. Check the worker logs for permission errors. **Activation** is a separate operator action after verifying all three public releases and their writers. Review [apps.yaml](../../hosting/kubernetes/flux/apps.yaml), then run `kubectl apply --server-side -f hosting/kubernetes/flux/apps.yaml`. Each account can get and patch one named Deployment and list Pods and ReplicaSets in `music-data` for readiness. Flux polls every two minutes. Services, policies, disks, edge, Tap and proxy remain operator-managed.
