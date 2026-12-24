# 008G · Move Player without changing its address

**Can a returning listener sign in at [the same address](https://music.jedthompson.co.uk/) and find The Tide Tables through the public Catalogue?** **Yes.** Chrome passed with both a restored session and a fresh sign-in. Local `codex/008g-player-cutover` starts at `db2cc9ed392bb439ec1ce12e7bc5991fb5d3fcdc` with the [008F image pins](008f-hosted-apps.md#public-rollout).

## Switch and verify

1. Check the worker can schedule Player and the [transfer forecast](008e-public-catalogue.md#cost-and-follow-up) stays within $40/month. Deploy the pinned Player internally. Verify the running image and review the [edge changes](../../../hosting/kubernetes/edge/README.md), including request limits and network access.
2. Note the old DNS value. Change only `music` to the existing load balancer. Use HTTP-01 at the switch. Downtime is fine. Fix problems in place or restore the old DNS value if useful. Keep the private feed, databases and Terraform untouched. Never serve the [previous Catalogue image or snapshot](008e-public-catalogue.md#private-update) publicly.
3. Verify trusted HTTPS, a served asset from the tested build and unchanged OAuth metadata with no redirect. Check the public library, listener DID, sign-in, reload, live search and sign-out. Recheck Artist and Catalogue after the edge restart. Leave writes for [008H](008h-hosted-demo.md).

The independent reviewer checks the rendered access rules and public release evidence. Record what worked, anything unverified and the release instructions. Keep credentials and callbacks private.

## Public cutover · 23 December 2026

[Open Player](https://music.jedthompson.co.uk/), choose **Open public library** and expand **Artist catalogue**. Look for **Search publishers**, search for **tide** and open **The Tide Tables**. The older Pages version shows the publisher’s singles directly.

**Deployment.** The reviewer checked the [edge and policy changes](https://github.com/jedster1111/decentralised-music-data/blob/405e4e69fb0a0039f9a1a39d5a92db11e0e9af55/hosting/kubernetes/edge/README.md#move-player-from-pages) in `0e42895`. The server diff showed only the route configuration, network policies and planned edge restart. The internal Player endpoint was ready on 8080 with the [008F digest](../../../hosting/kubernetes/player/kustomization.yaml) before DNS changed. Only `music` changed, from CNAME `jedster1111.github.io.` to A `209.38.163.203` with automatic TTL (about 30 minutes). Pages was left untouched.

**HTTPS.** Authoritative DNS showed the A record at 22:10:18 UTC. The edge restart began at 22:10:31. The pod was ready in three seconds. HTTPS still failed certificate verification at 22:11:15 and passed at 22:11:25. Windows and Node trusted the certificate expiring 23 March 2027. Renewal remains unobserved. Artist metadata and Catalogue search worked after the restart. The workstation initially cached Pages.

**Independent check.** With the new address and normal hostname and certificate checks, the reviewer confirmed the script `index-OeW90oCW.js` matched the cluster build byte for byte. The HTML differed locally only in carriage returns. The [metadata](https://music.jedthompson.co.uk/client-metadata.json) was 200 JSON without a redirect and matched Pages exactly, including the root callback and seven library actions. [Search](https://catalogue.jedthompson.co.uk/artists?q=tide) returned The Tide Tables and allowed the music origin.

**Operations.** All six deployments were ready with zero restarts. Removed the superseded routes ConfigMap and temporary kubeconfig. Reservations reached 907m of 920m CPU and 1,158 of 1,465 MiB. The same load balancer and three volumes keep estimated fixed costs near $30/month before usage and tax. The latest report still showed 0.18 GB as of 23 December 00:00 UTC. [Recheck after the 24 December refresh](008e-public-catalogue.md#cost-and-follow-up). No new fixed charges.

**Chrome.** Player restored the existing listener session at the original URL. After sign-out and reload, the public library and search still worked. Jed then authorised a fresh login as `music-data-test.bsky.social`. Player returned to the root URL with no callback parameters. Account details showed `did:plc:jjo5byrotxycqwottwh2tlfd` with create and delete access to all three library collections and update access to tracks only.

After another reload, the listener stayed signed in with nine tracks, two releases and one artist. Searching **tide** returned The Tide Tables. *North Pier (Single)* opened the same *Loud Bark* recording as the [HTTP lookup](../../../apps/catalogue/api.md#follow-a-release) and showed **In library**. Signing out and reloading restored **Sign in with test account** and **Open public library**.

**DNS and cache.** After a Windows DNS cache refresh the old IPv6 result still led to Pages while IPv4 had switched. By 22:35 UTC a normal HTTPS request reached London. The in-app browser continued loading the old `index-B7Z6gY65.js` past the original DNS lifetime. At 22:52 UTC a new in-app tab still showed **Singles**. Use Chrome for the indexed demo. The reason for the difference is unconfirmed.

**Local checks.** All 295 tests and both default builds passed with loopback access, as did the cluster build, five workflow tests and offline Kubernetes checks. No music records changed.

**Review outcome.** The independent reviewer accepted the Chrome demo and found no blocker. The in-app browser difference remains open. [008H](008h-hosted-demo.md) is a separate proposal.
