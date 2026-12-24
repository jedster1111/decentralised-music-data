# Hosting and deployment

We host Player, Artist and Catalogue together in London. DigitalOcean manages our Kubernetes cluster, which runs all three apps on one server. We can update each app independently and keep the demo online when the development machine is off.

## What happens when I open Player?

Open [Player](https://music.jedthompson.co.uk/), choose **Open public library** and search for **tide** under **Artist catalogue**. That short journey uses three different sources.

| What you see | Where it comes from |
| --- | --- |
| The Player interface | London sends the files that run in your browser. [Artist](https://artist.jedthompson.co.uk/) works the same way at its own address. |
| The listener’s saved tracks | Player reads saves directly from the listener’s public AT Protocol repository. Each saved track, artist or release is a record in that account. |
| [The Tide Tables in search results](https://catalogue.jedthompson.co.uk/artists?q=tide) | Catalogue answers from a searchable copy of public music records in London. A private service called Tap follows changes on the AT Protocol network and feeds them to Catalogue. |

When a listener saves a track, Player writes to that same repository. Artist publishes to the band’s own repository. The apps restrict writes to the two [test accounts](../README.md#run-player-and-artist).

One load balancer receives traffic for all three addresses. Behind it, Traefik handles HTTPS and sends each request to the right app. Visitors can fetch the two sites and use [three read-only Catalogue requests](catalogue-api.md#requests). Tap and the tools for monitoring it stay private.

**Search can fall behind.** If the band edits a link, Catalogue may still show the previous details. When you choose **Listen** on a save linked to the band’s recording, Player [reads the recording directly](architecture.md#what-happens-when-you-save-a-track). Apple Music or YouTube supplies the audio. An open Player can still follow that link during a Catalogue outage.

## How does a change go live?

Suppose we change the search hint in Player. **Merging into protected `main` is the release decision.** No one needs to log in to London to install the update.

1. **GitHub Actions checks the change.** Once the project checks and infrastructure validation pass on `main`, GitHub compares each app with the last version marked for deployment. Only Player needs a new release in this example. A change to shared code can affect all three.
2. **GitHub publishes the release.** The workflow packages Player into a container image and tests it. It publishes the image to GitHub Container Registry along with instructions telling Kubernetes exactly which version to run. Both are public.
3. **London pulls the update.** Flux runs inside the cluster and checks the registry every two minutes. It applies the new Player instructions and checks readiness. Artist and Catalogue keep running. GitHub needs no Kubernetes credentials.

A successful publication tells us the update is available. To [verify it reached visitors](../hosting/README.md#see-whats-live), compare the published version with the running one and look for the new hint on the public site.

## What stays manual?

- **The cluster and its private network** have a [separate Terraform workflow](hosting/infrastructure.md). The operator first authorises Terraform to prepare a plan, then reviews the proposed changes before approving them. We keep the plan and Terraform’s record of existing resources in private DigitalOcean Spaces storage.
- **Shared services** such as [HTTPS routing](../hosting/kubernetes/edge/README.md), storage and [Tap](../hosting/kubernetes/README.md) are managed from an approved workstation. A routine app release leaves them alone.

## Why one cluster?

Sharing one server (the Kubernetes worker) and one load balancer keeps costs down. The [project estimate](working/work-packages/008e-public-catalogue.md#cost-and-follow-up) is about **$30 per month** before usage and tax. We monitor usage against a $40 monthly budget because spend alerts cannot enforce a cap.

The trade-off is downtime. If the worker is unavailable, all three sites can stop responding. Player has no fallback on GitHub Pages. The original music records remain in the listener’s and publisher’s repositories, where other clients can still read them.
