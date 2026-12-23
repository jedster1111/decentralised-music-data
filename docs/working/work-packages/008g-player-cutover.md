# 008G · Move Player without changing its address

**Can a returning listener sign in at [the same address](https://music.jedthompson.co.uk/) and find The Tide Tables through the public Catalogue?** Jed approved the real switch from Pages. Local `codex/008g-player-cutover` starts at `db2cc9ed392bb439ec1ce12e7bc5991fb5d3fcdc` with the [008F image pins](008f-hosted-apps.md#public-rollout).

## Switch and verify

1. Check the worker can schedule Player and the [transfer forecast](008e-public-catalogue.md#cost-and-follow-up) stays within $40/month. Deploy the pinned Player internally. Verify the running image and review the [edge changes](../../../hosting/kubernetes/edge/README.md), including request limits and network access.
2. Note the old DNS value. Change only `music` to the existing load balancer. Use HTTP-01 at the switch. Downtime is fine. Fix problems in place or restore the old DNS value if useful. Keep the private feed, databases and Terraform untouched. Never serve the [previous Catalogue image or snapshot](008e-public-catalogue.md#private-update) publicly.
3. Verify trusted HTTPS, a served asset from the tested build and unchanged OAuth metadata with no redirect. Check the public library, listener DID, sign-in, reload, live search and sign-out. Recheck Artist and Catalogue after the edge restart. Leave writes for [008H](008h-hosted-demo.md).

The independent reviewer checks the rendered access rules and public release evidence. Record what worked, anything unverified and the release instructions. Keep credentials and callbacks private.
