# 008E · Put the read API behind HTTPS

**Can someone on another network use the [API guide](../../catalogue-api.md) to find The Tide Tables and open *North Pier (Single)*?** Three HTTPS GETs should do it, without a login, frontend or tunnel. Keep Player on Pages. Stop before [008F](008f-hosted-apps.md).

**Active** on local `codex/008e-public-catalogue` from `e6b99cadc5e88a009751f03f571ac8b81944b753` ([008C](008c-private-cluster.md#private-rollout-and-handoff)). Follow the [008 workflow](008-hosting.md#how-to-run-a-package). Jed skipped [008D](008d-live-discovery.md). Restarting with the same disks worked in 008C. We still don't know whether Tap recovers every missed edit or withdrawal.

## Smallest useful rollout

Keep the private pair. Add one file-configured [Traefik](https://doc.traefik.io/traefik/reference/install-configuration/providers/others/file/) with no cluster credentials and one [regional load balancer](https://docs.digitalocean.com/products/kubernetes/how-to/configure-load-balancers/) explicitly set to `REGIONAL`. Forward TCP. Use port 80 only for [HTTP-01](https://letsencrypt.org/docs/challenge-types/) and redirects. Terminate TLS at Traefik with one private certificate volume and one writer. Only the edge can reach Catalogue over HTTP. Leave Tap and the existing operator access private.

Jed approved [active publishers only and a shared request limit](../decisions.md#hosting-the-prototype), the reviewed PR and release, and keeping the demo running within $40/month. The [publisher](../../../.github/workflows/catalogue.yml) requires the current commit on main. Check DNS ownership and collisions before changing only `catalogue.jedthompson.co.uk`. One [regional HTTP node](https://docs.digitalocean.com/products/networking/load-balancers/details/pricing/) adds $12/month and [1 GiB](https://docs.digitalocean.com/products/volumes/details/pricing/) adds $0.10. Estimated total $30/month before usage and tax. Check transfer and spend alerts separately.

## Checks that change the launch decision

| Check | What would stop us |
| --- | --- |
| Update the [cross-publisher test](../../../apps/catalogue/index.test.ts) for the agreed visibility rule, including reactivation, deletion and an active account without a profile. | A hidden publisher's data comes back by direct link or through somebody else's tracklist. |
| Check pinned images and relevant [008A findings](008a-hosting-review.md), actual firewall, Services, policies, logs and certificate storage. Inspect the current feed, cursor, queues, disk, profile count and available worker resources. | Private access or credentials leak, a stale or blocked feed, insufficient capacity or a search already beyond its [512-key limit](../../catalogue-api.md#limits-per-request). |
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

**Next.** The [edge render](../../../hosting/kubernetes/edge/README.md) passed the server dry run. The diff only added eight objects. The separate contact Secret is in place. The edge has not been applied. Catalogue DNS returned NXDOMAIN and Player still pointed to Pages. Confirm DNS editor access, reconnect with fresh credentials, then follow the guide. Fixed costs remain $17.90/month before usage and tax.
