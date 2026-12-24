# 008E · Put the read API behind HTTPS

**Can someone on another network use the [API guide](../../../apps/catalogue/api.md) to find The Tide Tables and open *North Pier (Single)*?** Three HTTPS GETs should do it, without a login, frontend or tunnel. Keep Player on Pages. Stop before [008F](008f-hosted-apps.md).

**[Public demo verified](#public-demo).** Started on local `codex/008e-public-catalogue` from `e6b99cadc5e88a009751f03f571ac8b81944b753` ([008C](008c-private-cluster.md#private-rollout-and-handoff)). Follow the [008 workflow](008-hosting.md#how-to-run-a-package). Jed skipped [008D](008d-live-discovery.md). Restarting with the same disks worked in 008C. We still don't know whether Tap recovers every missed edit or withdrawal.

## Smallest useful rollout

Keep the private pair. Add one file-configured [Traefik](https://doc.traefik.io/traefik/reference/install-configuration/providers/others/file/) with no cluster credentials and one [regional load balancer](https://docs.digitalocean.com/products/kubernetes/how-to/configure-load-balancers/) explicitly set to `REGIONAL`. Forward TCP. Use port 80 only for [HTTP-01](https://letsencrypt.org/docs/challenge-types/) and redirects. Terminate TLS at Traefik with one private certificate volume and one writer. Only the edge can reach Catalogue over HTTP. Leave Tap and the existing operator access private.

Jed approved [active publishers only and a shared request limit](../decisions.md#hosting-the-prototype), the reviewed PR and release, and keeping the demo running within $40/month. The [008E publisher](https://github.com/jedster1111/decentralised-music-data/blob/17ef3f8dfc940b733e33b439a3627d06f04c7c3a/.github/workflows/catalogue.yml) required the current commit on main. Check DNS ownership and collisions before changing only `catalogue.jedthompson.co.uk`. One [regional HTTP node](https://docs.digitalocean.com/products/networking/load-balancers/details/pricing/) adds $12/month and [1 GiB](https://docs.digitalocean.com/products/volumes/details/pricing/) adds $0.10. Estimated total $30/month before usage and tax. Check transfer and spend alerts separately.

## Checks that change the launch decision

| Check | What would stop us |
| --- | --- |
| Update the [cross-publisher test](../../../apps/catalogue/index.test.ts) for the agreed visibility rule, including reactivation, deletion and an active account without a profile. | A hidden publisher's data comes back by direct link or through somebody else's tracklist. |
| Check pinned images and relevant [008A findings](008a-hosting-review.md), actual firewall, Services, policies, logs and certificate storage. Inspect the current feed, cursor, queues, disk, profile count and available worker resources. | Private access or credentials leak, a stale or blocked feed, insufficient capacity or a search already beyond its [512-key limit](../../../apps/catalogue/api.md#limits-per-request). |
| Repeat the three reads externally with normal TLS verification. Compare the publisher, release, recording and links with the private lookup. Across the reads send no Origin, the Player origin and an unrelated origin. | Wrong result or certificate, missing no-store, cookies or browser permission for the wrong site. Only Player should receive the CORS header. |
| Try a wrong host, a private path such as `/feed` and a non-GET. Check request size, timeouts and concurrency. Send one small burst through the real limiter, then retry. | A route bypasses the allowlist, or excess requests reach Catalogue instead of getting 429, or ordinary reads fail to recover. |
| Verify one billable load balancer and one new disk. Check actual transfer, remaining allowance and time of next review. | Unexpected resources or projected spend beyond agreement. Withdraw the route and check for continuing charges. |

**Independent review.** Repeat the lookup from the guide alone. Challenge exposure and cost. Record evidence, anything untested and how to withdraw the edge without touching discovery.

## What we cut and why

- One shared limit replaces client IP forwarding and fairness tests. Check it across the three routes. At 12 requests/minute even continuous 1 MiB answers would send about 506 GiB in 30 days, before error responses, headers, TLS and other traffic. This bounds successful response bodies only.

- [API tests](../../../apps/catalogue/api.test.ts) already cover empty results, malformed queries, missing editions, unavailable SQLite and oversized requests. Keep those tests. A second live suite would exercise the same code. Check the Player error display when [008F](008f-hosted-apps.md) enables hosted browsing.
- Use real certificate issuance, inspect the private mount and document reissue. Skip the staging renewal rehearsal and forced restart. Certificate renewal remains unproven until observed.
- Skip the outage drill and new availability alerts. [008C](008c-private-cluster.md#private-rollout-and-handoff) exercised the attended feed watcher. Check it separately because a successful read can be stale. Keep spending alerts and check usage again in [008H](008h-hosted-demo.md).

## Private update

23 December 2026. Jed authorised [PR #8](https://github.com/jedster1111/decentralised-music-data/pull/8), merge after checks and public image publication. Both [jobs passed](https://github.com/jedster1111/decentralised-music-data/actions/runs/51429742546). The merged tree matched the reviewed branch. Local `codex/008e-rollout` starts at `17ef3f8dfc940b733e33b439a3627d06f04c7c3a`. [Publish Catalogue](https://github.com/jedster1111/decentralised-music-data/actions/runs/51430141720) passed. The anonymous pull, source label and deployed image ID matched the [new pin](../../../hosting/kubernetes/release.json).

**Tests and independent review.** Two channel tests assumed an unknown publisher could serve releases. Supplying the existing active identity fixed the fixtures. All 287 tests, both builds, five hosting tests and offline rendering passed. The reviewer checked reordered deletion and reactivation, newer replacements and indexed SQLite reads. An old read-only snapshot exposed a suspended account's recording. Restarting in `discover` hid it. Never route public traffic to an old snapshot or the previous image.

**Edge review.** Isolated Traefik 3.8.3 redirected HTTP, denied operator paths and admitted 12 requests before 429 even when the caller changed the bucket header. Another request got through after six seconds. The disconnected backend gave 502. The cached Trivy scan found no Go matches and four BusyBox advisories across three packages including the high-severity FTP resume issue. No public handler used those utilities. Recheck the [next Alpine rebuild](https://secdb.alpinelinux.org/v3.25/main.json). The Catalogue dependency audit still reported [the 008A Zod finding](008a-hosting-review.md). Dependency and base image inputs were unchanged.

**London around 20:28 UTC.** The control plane denied anonymous listing with 403. Both retained claims, PV identities and backing disks matched. We replaced only Catalogue. The proxy still uses the 008C image. One active account, no inactive rows and one retained profile. Twelve pods used about 674 MiB of 1,465 MiB allocatable. Both disks had over 3 GiB free. The feed connected with empty queues and the cursor advanced from 36789445114 to 36789453857. Private reads found The Tide Tables, three releases and *North Pier (Single)* with *Loud Bark* and one link.

The [edge render](../../../hosting/kubernetes/edge/README.md) passed the server dry run. The diff only added eight objects. The separate contact Secret stayed outside Git.

## Public demo

**23 December 2026 · [Search](https://catalogue.jedthompson.co.uk/artists?q=tide) → [editions](https://catalogue.jedthompson.co.uk/artist?did=did%3Aplc%3Aghxhnq7kuk2yazw23k3tnoau) → [North Pier (Single)](https://catalogue.jedthompson.co.uk/release?uri=at%3A%2F%2Fdid%3Aplc%3Aghxhnq7kuk2yazw23k3tnoau%2Fuk.co.jedthompson.music.catalogue.release%2F3n5c54naqvl2l).** The browser found three editions and *Loud Bark* with the expected YouTube link. No login or port-forward. The reviewer followed the [guide](../../../apps/catalogue/api.md) independently. All three GETs returned 200 and the full release JSON matched the private result (SHA-256 `fa0957182c8055850b6d580daaefcefa5916aafcb0eb55956d6dd8c44a62338c`).

**Routing and TLS.** Added only the Catalogue A record. Both authoritative servers, Google and Cloudflare agreed. Player stayed on Pages and returned 200. The default Windows resolver still returned NXDOMAIN at 20:46 UTC. The browser resolved the hostname normally. The independent command-line check used the public DNS answer and preserved hostname and certificate verification. Both checks ran from the workstation outside the cluster. A second client network was not verified.

The first HTTP-01 attempt hit a connection reset during load balancer startup. We scaled only the edge down, changed the [built-in challenge delay](../../../hosting/kubernetes/edge/traefik.env) to 30 seconds, then restarted with the same disk. HTTP redirected with 307. Windows and Node trusted the certificate, expiring 23 March 2027 at 19:42 UTC. ACME storage remained mode 0600 on remount. Renewal remains untested. The initial immutable settings ConfigMap and temporary kubeconfig were removed.

**Access and limits.** Only the exact Player Origin received browser permission. All reads had `no-store`, no cookies and no credential permission. Wrong Host, POST, unknown path, health, readiness, feed, metrics, Tap cursor and Traefik API paths returned 404. Rotating a caller-supplied bucket header across all three routes yielded twelve 200s and then 429 in 1.35 seconds. Six seconds later the next GET returned 200. The marker was absent from current logs.

DigitalOcean reported one healthy London regional HTTP node forwarding TCP 80 and 443. The managed public-access firewall had no inbound rules. The worker firewall permits private address ranges and the edge policy accepts the dedicated VPC. Keep the VPC dedicated. All other Services stayed ClusterIP. All four workloads were ready with zero container restarts and no service account tokens. Thirteen pods used about 599 MiB including 33 MiB for Traefik. One retained profile, both queues empty. The [private watcher](../../../hosting/kubernetes/watch.js) advanced from 36789895094 to 36789909213 at 20:45–20:46 UTC.

## Cost and follow-up

**Keep running within $40/month.** $12 worker + $5 Spaces + $0.90 retained pair + $12 regional load balancer + $0.10 disposable TLS volume = **$30/month** before tax and overages. Only the edge uses a load balancer. [Withdrawal](../../../hosting/kubernetes/edge/README.md#withdraw) includes removing the Service and certificate disk to stop the extra charges. Scaling down alone leaves them billable.

From 20:27:13 to 20:38:36 UTC before public serving, worker eth0 received 1,603,506,389 bytes and sent 22,986,841. At that rate 30 days would mean 5,667 GiB in and 81 GiB out. This short interval included deployment traffic. It cannot establish steady usage. [Public responses through the load balancer](https://docs.digitalocean.com/products/networking/load-balancers/details/pricing/#bandwidth) count once. At 12 maximum-sized answers per minute, successful bodies add about 506 GiB in 30 days. The limit excludes rejected traffic and TLS overhead.

[Team transfer](https://docs.digitalocean.com/platform/billing/bandwidth/) showed 0.18 of an estimated 500 GB used, about 499.82 GB remaining on that delayed report. Check again on **24 December 2026** after the daily refresh. The shared $100 product alert starts at $50 and cannot enforce the $40 incremental budget. Review the public bill separately. Withdraw the edge if the forecast exceeds agreement.

**Review outcome.** No blocker for [008F](008f-hosted-apps.md). Use `https://catalogue.jedthompson.co.uk` as the fixed origin. The reviewer caught that changing the guide's default would make private checks hit the public index. Local and operator instructions now select loopback explicitly. Independent checks covered the public reads and the visibility regression. We did not rehearse outages or prove continuous freshness.
