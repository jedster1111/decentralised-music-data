# Hosting the music apps

Player, Artist and Catalogue share one Kubernetes cluster in DigitalOcean’s London region. **A checked merge to `main` releases the affected apps automatically.** GitHub publishes each release and Flux installs it inside the cluster. Ordinary app changes need no cluster login or Terraform run.

Start with [Hosting and deployment](../docs/hosting.md) for a tour of the system and the trade-offs behind it.

| What are you changing? | Start here |
| --- | --- |
| App code or how an app runs | [Release an app](#release-an-app) |
| Public addresses, certificates or request limits | [HTTPS routing](kubernetes/edge/README.md) |
| The feed that keeps artist search up to date | [Private discovery](kubernetes/README.md) |
| The cluster or its private network | [Infrastructure](#deploy-the-london-cluster) |

## Release an app

1. [Review what will become public](../docs/hosting/releases.md#before-merging). Anyone can download the images and deployment instructions. Keep credentials, private inventory and live data out of both.
2. Merge the reviewed change. Once [both checks](../.github/workflows/check.yml) pass on protected `main`, GitHub compares each app with its last promoted version. A Player-only edit leaves Artist and Catalogue alone. A shared change can release all three.
3. [Check the result](#see-whats-live). A documentation edit alone selects no app, but a successful run can pick up an earlier unpublished change.

### See what's live

Start with the [Actions summary](https://github.com/jedster1111/decentralised-music-data/actions/workflows/check.yml). Allow a few minutes, then [compare the published and running versions](../docs/hosting/releases.md#see-whats-live) and check the change on the public site.

For a quick check, open [Player](https://music.jedthompson.co.uk/), choose **Open public library** and search **Artist catalogue** for **tide**. Expect **The Tide Tables**. If new edits are missing, [check the private feed](kubernetes/README.md#reconnect-to-the-running-demo). A working search can still return an old result.

### Pause or recover

Fix or revert a bad release on `main` and verify it again. Before manual maintenance, [suspend Flux for the affected app](../docs/hosting/releases.md#pause-or-recover). Otherwise it can undo a manual change. Reapplying the initial installation can stop discovery.

## Try the safeguards offline

From the repository root with Node 26, npm 12 and kubectl 1.36, install the hosting dependency once. The two checks then run without cluster access.

```sh
npm --prefix hosting ci --ignore-scripts
node --test hosting/*.test.js
node hosting/kubernetes/check.js
```

For Docker checks, see [testing the Catalogue image](../docs/hosting/releases.md#test-the-catalogue-image).

### Browser images

The [browser image checks](../docs/hosting/releases.md#browser-images) build each site separately. Hosted Player uses the public Catalogue. Local Player reads singles directly by default.

## Deploy the London cluster

The [infrastructure workflow](../docs/hosting/infrastructure.md) creates the network and cluster. An operator installs [discovery](kubernetes/README.md#render-and-review), the [public routes](kubernetes/edge/README.md) and [Flux](../docs/hosting/releases.md#install-flux-once) separately.

### Access

GitHub has [separate credentials for planning and applying](../docs/hosting/infrastructure.md#access). Kubernetes administration stays on the approved workstation.

### Plan, approve and recheck

[Review the plan and cost](../docs/hosting/infrastructure.md#plan-approve-and-recheck) before approving changes. The follow-up plan should show no changes.

### Stop and reconcile

After a failure, [check existing resources and charges](../docs/hosting/infrastructure.md#stop-and-reconcile) before retrying. Keep the same state and encryption key. [Cleanup needs separate approval](../docs/hosting/infrastructure.md#separately-authorised-cleanup).
