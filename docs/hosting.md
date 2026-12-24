# Hosting and deployment

We host two web apps and a read-only API on a single Kubernetes cluster. They share one server and one load balancer, but we can release each app independently. DigitalOcean manages the cluster in its London region (`lon1`).

## What we host

| Service | What runs on the cluster |
| --- | --- |
| [Player](https://music.jedthompson.co.uk/) and [Artist](https://artist.jedthompson.co.uk/) | Each site serves the files for a web app that runs in the visitor’s browser. |
| [Catalogue](../apps/catalogue/api.md#requests) | A public API answers artist and release queries from a searchable copy of public music records. |
| [Tap](../hosting/kubernetes/README.md) | A private service follows changes on the AT Protocol network and feeds them to Catalogue. |

The load balancer forwards incoming connections to Traefik, which handles HTTPS and routes requests by hostname. Only the two websites and the three Catalogue API routes are public. Tap and the monitoring tools stay private.

## Where the music data lives

Listeners keep their saves in their own AT Protocol repositories. Artists keep their releases, recordings and streaming links in theirs. The browser apps read and write those records directly. The prototype limits writes to the [two test accounts](../README.md#run-player-and-artist). Apple Music and YouTube provide the audio.

If Catalogue falls behind or goes offline, search results can be stale or unavailable. An open Player can still read the listener’s library. It [looks up current streaming links](architecture.md#what-happens-when-you-save-a-track) directly in the artist’s repository.

## How does a change go live?

**Merging into protected `main` is the release decision.** Routine updates happen automatically, without an operator signing in to the cluster.

1. **GitHub Actions identifies which apps changed.** Once the project checks and infrastructure validation pass, the workflow compares each app with the last version marked for deployment. A change to Player’s search hint affects only Player. A change to shared code can affect all three.
2. **GitHub publishes each release.** The workflow builds and tests a container image for each affected app. It publishes the image to GitHub Container Registry along with instructions telling Kubernetes exactly which version to run. Both are public.
3. **Flux installs the update.** Flux runs inside the cluster and checks the registry every two minutes. It applies the new instructions and checks that the updated app is ready. GitHub needs no Kubernetes credentials.

To [verify a release](../hosting/README.md#see-whats-live), compare the published version with the running one and check the change on the public site.

## What stays manual?

- **The cluster and its private network** have a [separate Terraform workflow](hosting/infrastructure.md). The operator first authorises Terraform to prepare a plan, then reviews the proposed changes before approving them. We keep the plan and Terraform’s record of existing resources in private DigitalOcean Spaces storage.
- **Shared services** such as [HTTPS routing](../hosting/kubernetes/edge/README.md), storage and [Tap](../hosting/kubernetes/README.md) are managed from an approved workstation. A routine app release leaves them alone.

## Why one cluster?

Sharing the server and load balancer keeps costs down. The [project estimate](working/work-packages/008e-public-catalogue.md#cost-and-follow-up) is about **$30 per month** before usage and tax. We monitor usage against a $40 monthly budget because spend alerts cannot enforce a cap.

The trade-off is a single point of failure. If the server goes down, both sites and the API go offline. Player has no fallback on GitHub Pages. The original music records remain in the listener’s and publisher’s repositories, where other clients can still read them.
