# 008 · Host Player, Artist and Catalogue

**Hosting and automatic delivery complete · 24 December 2026.** London serves all three apps. [GitHub Pages is retired](008g2-retire-pages.md#retirement-verified). Use the [operator guide](../../../hosting/README.md) for releases and recovery.

## What we verified

- **Public reads.** In signed-out [Player](https://music.jedthompson.co.uk/), open the public library and search **Artist catalogue** for **tide**. Choose **The Tide Tables** and **North Pier (Single)**. Player showed *Loud Bark* as **In library**. Expanding *Loud Bark* in [Artist](https://artist.jedthompson.co.uk/) and [following the release over HTTP](../../../apps/catalogue/api.md#follow-a-release) gave the same recording URI as Player, ending in `3n5c54naqvk2l`.
- **Sign-in.** The [publisher](008f-hosted-apps.md#public-rollout) and [listener](008g-player-cutover.md#public-cutover--23-december-2026) each signed in, reloaded and signed out on their own sites. Neither trial changed a record.
- **Delivery.** In [008G1](008g1-app-delivery.md#player-only-proof--24-december-2026), a checked merge updated Player in 126 seconds. Artist, Catalogue and Tap kept running in the same pods.

**Independent review.** The reviewer repeated the three HTTP requests and checked the recording against the publisher’s public repository. Its full URI, title and source URL matched. The URI stays the same across edits, so matching it alone could hide a stale link. We [skipped 008D](008d-live-discovery.md). Recovery of missed edits and withdrawals remains unverified.

**Hosted writes.** [008H](008h-hosted-demo.md) remains a proposal. Only the [local trial](007e-player-catalogue.md#live-trial--23-december-2026) followed an edited link from a new save. It opened the embed. Actual playback remains unverified.

**Cost.** At 01:58 UTC on 24 December the [team transfer report](008e-public-catalogue.md#cost-and-follow-up) still showed the 23 December update. Check again after the daily refresh and compare project charges with the [monthly budget](../../hosting.md#what-keeps-costing-money). The $30 estimate covers fixed resources before usage and tax. The ceiling is $40.

**Closeout checks.** Local branch `codex/008-wrap-up` started at `1a52493ae03cc554329d115322ca381d20e2bc8b`. Both sites and their scripts returned HTTP 200 without redirects. Both OAuth client IDs matched their sites. We made no public writes. After a fast-forward to `9adfddc`, `npm run check` passed 295 tests and both builds. All nine hosting tests and offline Kubernetes checks passed.

## Original demo and package scope

With the development machine off, publish a single in Artist, find it from another network through both Player and an ordinary HTTP client, save it, then follow an edited link from the same save. Visitors can browse all three services. Only the two [dedicated accounts](../../../README.md#run-player-and-artist) can make changes through the apps. An operator can update the services and explain the monthly bill. Recovery of missed edits remains open.

| Package | What the reviewer can demonstrate |
| --- | --- |
| [008A · Security review](008a-hosting-review.md) | Trace a browser write and a discovered record. Each risk has evidence, a priority, an owner and a retest. |
| [008B · Catalogue runtime](008b-catalogue-runtime.md) | Run a production image locally, reject excessive work and recover on the next valid request. |
| [008C · Private cluster](008c-private-cluster.md) | Run Terraform remotely, apply a reviewed plan, confirm a second plan is empty and read a release privately after replacing the pods. |
| [008D · Live discovery](008d-live-discovery.md) | Skipped. Missed edits and rebuilding from empty stores remain unverified. |
| [008E · Public Catalogue](008e-public-catalogue.md) | Follow a release over HTTPS and demonstrate rate limiting, recovery and private administration. |
| [008F · Hosted apps](008f-hosted-apps.md) | Sign in to Artist on its own origin and check the Player build’s Catalogue destination. |
| [008G · Move Player](008g-player-cutover.md) | Sign in at the same URL and find The Tide Tables through the live Catalogue. |
| [008G1 · Deploy the apps from main](008g1-app-delivery.md) | See a checked change to app code or Kubernetes configuration go live without a workstation rollout. |
| [008G2 · Retire Pages](008g2-retire-pages.md) | Remove the second Player publication path after 008G1 and verify the same London site. Independent of 008H. |
| [008H · Hosted demo](008h-hosted-demo.md) | Proposed. Publish a single, find it over HTTP and in Player, save it and follow an edited link from the same save. |

A and B need no cloud spend. C provisions the London cluster. E opens the first new public route. G changes an existing public site. Leave the local MCP server, old demos, audio hosting, multi-user writes, shared record format changes and [authorship questions](../artist-attribution.md) outside 008.

## Original plan and deployment history

Planning branch `codex/008-hosting-plan` started at `29211cb65f4e6526fea845f8546a0936bbc83ce9` on local `main`. [Jed’s choices](../decisions.md#hosting-the-prototype) explain the trade-offs. The manual releases and Pages fallback below were superseded by [automatic releases](008g1-app-delivery.md) and [Pages retirement](008g2-retire-pages.md).

### Deployment review after 008G

- **Retire Pages separately.** The [old fallback](https://github.com/jedster1111/decentralised-music-data/blob/405e4e69fb0a0039f9a1a39d5a92db11e0e9af55/.github/workflows/pages.yml) required a privileged workflow and served a different Player build. Restoring it would require DNS changes. [008G2](008g2-retire-pages.md) trades that backup for one supported release path.
- **Simplify routine releases in [008G1](008g1-app-delivery.md).** Remove manual digest copying and the separate app dispatch. Keep the [private installation steps](../../../hosting/kubernetes/README.md#render-and-review) out of the release guide's everyday path. Reusing them could stop discovery. Keep tests for who can release and which resources change. The [current tests](../../../hosting/workflows.test.js) also pin job names and command order, which makes safe workflow edits harder.
- **Keep the rest for now.** One [edge](../../../hosting/kubernetes/edge/README.md) handles three hosts, TLS and request limits. The [proxy](../../../scripts/tapProxy.js) restricts where publisher discovery can connect. The [Terraform split](../../../hosting/README.md#access) keeps read and write access separate for billable changes. An app edit can leave all three untouched.

## Proposed layout

```mermaid
flowchart LR
    Visitor[Browser or HTTP client] -->|HTTPS| LB[One regional load balancer]
    subgraph DOKS[DigitalOcean Kubernetes]
        Edge[Traefik terminates TLS] -->|HTTP| Player[Player static files]
        Edge -->|HTTP| Artist[Artist static files]
        Edge -->|HTTP GET| API[Catalogue]
        Edge --- Certs[(Certificate storage)]
        Tap[Private Tap] -->|Discovery events| API
        Tap --- T[(Tap volume)]
        API --- C[(SQLite index)]
    end
    LB -->|TCP carrying TLS| Edge
    Relay[AT Protocol relay and repositories] -->|Public data| Tap
    Visitor -->|Direct reads and authorised writes| PDS[Artist and listener repositories]
```

- Keep `music.jedthompson.co.uk` for Player. Propose `artist.jedthompson.co.uk` and `catalogue.jedthompson.co.uk`. Keep DNS with the existing provider. Browsers still handle OAuth, PDS operations, MusicBrainz and provider embeds directly. No account secrets or audio go through Catalogue.
- Use [Terraform](https://docs.digitalocean.com/reference/terraform/reference/resources/kubernetes_cluster/) for the cluster and access controls. Use [Kustomize with kubectl](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/) for application resources. Let Kubernetes provision the load balancer and disks once. Avoid managing those same objects in Terraform. Start without a custom Helm chart. Revisit Helm for an upstream component that removes maintenance work.
- Keep one Tap and one Catalogue consumer with [matching persistent state](007b-catalogue-index.md#rebuild). [ReadWriteOnce](https://kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes) permits several pods on one node. Prove replacements don't overlap. A single worker is a cost compromise for this prototype. Maintenance can interrupt all three sites. Extra workers alone cannot make this SQLite writer highly available.

### Who applies changes

**After [008G](008g-player-cutover.md).** The workstation and manual publication steps below describe the original rollout. [008G1](008g1-app-delivery.md) will use GitHub Actions and Flux for routine app releases. Terraform, networking and storage stay separate.

**First deployment in 008C.** Run Terraform only in [GitHub Actions](../../../.github/workflows/infrastructure.yml). Verify [DigitalOcean Spaces](008c-spaces.md) during the first cluster deployment. The manual workflow can create the `music-data` VPC and cluster. Review the sanitised summary in GitHub, approve that exact plan and require an empty follow-up plan. The saved binary stays in a private Spaces bucket. Keep the infrastructure credentials separate from image publishing and Kubernetes access.

For a Player release, change its image digest in the Kubernetes manifest, roll it out and check the result. Rolling back restores the old digest. Neither operation needs access to Terraform state. A future worker resize needs a reviewed Terraform change and a budget decision.

[Jed chose an operator](../decisions.md#hosting-the-prototype) using kubectl and Kustomize from an approved workstation. Keep the Kubernetes API restricted and each resource under a single owner. In [008C](008c-private-cluster.md), keep automatic checks and make Pages deployment a separate protected manual action to preserve the fallback.

### Where HTTPS ends

The load balancer forwards the encrypted connection to [Traefik at the cluster edge](008e-public-catalogue.md). Traefik presents the certificate for each hostname, renews it with Let's Encrypt and applies HTTP routing, timeouts and rate limits. This avoids giving the load balancer our keys or moving DNS to use [DigitalOcean’s managed Let's Encrypt integration](https://docs.digitalocean.com/products/networking/load-balancers/details/limits/). The [Player switch](008g-player-cutover.md) uses HTTP-01 after DNS changes. A short interruption is acceptable.

The last hop from Traefik to the three internal Services uses plain HTTP. Restrict those paths with network policies and assess the residual risk in [008A](008a-hosting-review.md), including OAuth callback queries. DigitalOcean includes [network and transport DDoS protection](https://docs.digitalocean.com/platform/ddos-protection/). Defer a paid web application firewall unless a specific threat warrants it. Neither protects the index from oversized publisher data arriving through Tap.

### How images reach the cluster

Publish three public packages in [GitHub Container Registry](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry). Use `ghcr.io/jedster1111/decentralised-music-data/{catalogue,player,artist}` if available. Keep separate images so an Artist release can leave the live feed alone. Prefer upstream images by reviewed digest for Tap and Traefik. Resolve [Tap’s advisory and distribution](008a-hosting-review.md#local-cases-for-008b) before deploying it. Store mutable data and TLS keys on their own volumes.

1. Pull requests run checks and local image tests. A manually dispatched [release workflow](https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images) on a trusted revision builds the selected images once, tests those exact images and inspects their contents before publishing. Grant package write access only to the publishing job. Never give it cluster credentials.
2. Tag with the source commit and record each registry digest alongside the tested revision. Verify anonymous pulls. Publication alone leaves the cluster unchanged. Deploy by [digest](https://kubernetes.io/docs/concepts/containers/images/) using a reviewed manifest change from the operator's machine.
3. Keep each deployed and previous known-good digest pullable. Revert the manifest for a rollback without rebuilding. Before pruning older versions, check references in all running and rollback manifests. Treat any public layer as permanently copyable.

## What it would cost

Illustrative USD per month, checked 23 December 2026. Confirm the available bundled plan, current prices, free allowances and taxes before applying. Jed wants about **$25/month** and will consider up to **$40/month** with measurements.

| Item | Small worker | If the worker needs more room |
| --- | ---: | ---: |
| One [Basic worker](https://www.digitalocean.com/pricing/kubernetes) at [bundled rates](https://www.digitalocean.com/pricing/droplets) | $12 · 1 vCPU, 2 GiB | $24 · 2 vCPU, 4 GiB |
| [Maximum memory allocatable to pods](https://docs.digitalocean.com/products/kubernetes/details/limits/#allocatable-memory) | 1 GiB | 2.5 GiB |
| One [regional HTTP load balancer](https://docs.digitalocean.com/products/networking/load-balancers/details/pricing/) | $12 | $12 |
| 10 GiB total of [standard volumes](https://docs.digitalocean.com/products/volumes/details/pricing/), e.g. 5 Tap, 4 Catalogue, 1 TLS | $1 | $1 |
| [Public GHCR image storage and transfer](https://docs.github.com/en/billing/concepts/product-billing/github-packages) | $0 | $0 |
| **Estimated fixed cost** | **$25** | **$37** |

Add $5/month for the [Spaces Standard subscription](https://docs.digitalocean.com/products/spaces/details/pricing/) that holds the state and plans. Private hosting comes to about $17.90/month for the worker, 9 GiB of disks and Spaces. The public setup would reach **$30/month** on the small worker or **$42/month** on the larger one, before tax and extras. The larger option would exceed the $40 ceiling.

**Both estimates require `ha = false` at cluster creation.** [DOKS 1.36 and later](https://docs.digitalocean.com/products/kubernetes/how-to/create-clusters/) default to a highly available control plane if the API request omits this field. That [adds $40/month](https://docs.digitalocean.com/products/kubernetes/details/pricing/) and still leaves us with one worker. [Default network load balancing](https://docs.digitalocean.com/products/kubernetes/how-to/configure-load-balancers/) adds $3 compared with the selected HTTP type.

Start with the small worker. With [008D's 20% margin](008d-live-discovery.md), the total pod budget is about 819 MiB on the small worker or 2 GiB on the larger one. Check remaining capacity on the live node, including scheduled system pods, recovery and rollout peaks. DigitalOcean [recommends more headroom and nodes for production](https://docs.digitalocean.com/products/kubernetes/concepts/best-practices/). Check registry, monitoring, state storage, backups, transient rebuild space and overages separately. Leave autoscaling off. [Spend alerts](https://docs.digitalocean.com/platform/billing/spend-alerts/) give notice but don't enforce a cap.

**Tap.** [007A](007a-observe-tap.md#live-checks--23-december-2026) measured about 3.9 MB/s received over 8.1 seconds. Held constant for 30 days that is 10.1 TB inbound, about 31 Mbit/s. [Ingress is free](https://www.digitalocean.com/pricing/kubernetes). The small worker contributes up to 2,000 GiB of outbound allowance over a full billing period. [Usage is pooled and prorated](https://docs.digitalocean.com/products/kubernetes/details/pricing/#bandwidth). An extra 100 GiB above the pool costs $1. Count API and static responses through the load balancer once. Measure sent traffic including protocol overhead, CPU, disk and replay before resizing.

[Tap](https://atproto.com/blog/introducing-tap) gives us verified records, backfill and discovery already exercised in 007. Filtering to one DID still downloaded the relay. If measurements are poor, compare [filtered Jetstream and replay](https://atproto.com/blog/introducing-bluesky-protocol-services) against those properties before changing the feed.

## Planning checks

On 23 December 2026 `npm run check` passed 270 tests and both builds on Node 26.15.1 and npm 12.2.3. [Player](https://music.jedthompson.co.uk/) and [metadata](https://music.jedthompson.co.uk/client-metadata.json) returned HTTP 200 without redirects. The HTML referenced the same JS and CSS filenames as the local build. The JSON contained the expected client ID, callback and scope. DNS pointed to `jedster1111.github.io`. Hosted sign-in and live writes were not tested here. [Artist](../../../apps/artist/App.tsx) accepts only loopback and [Player](../../../apps/player/catalogue/catalogueApi.ts) disables Catalogue in production. No infrastructure, DNS, deployment or music records changed.

## How to run a package

Follow the [workstream agreement](../orchestration.md). For 008, brief a high-effort implementer and a separate high-effort reviewer. Give the reviewer the full diff from the starting SHA and ask them to repeat the demo and challenge the failure case.

The orchestrator coordinates cloud, registry, DNS and live record changes. Confirm the budget, recurring costs, publication revision and destinations before spending or publishing. Keep pushes and merges with Jed unless explicitly authorised. Run the relevant image, infrastructure and live checks. Record running costs and retry instructions with the results.
