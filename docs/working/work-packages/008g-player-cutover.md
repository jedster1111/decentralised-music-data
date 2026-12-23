# 008G · Move Player without changing its address

**Proposed · after [008F](008f-hosted-apps.md).** Follow the [008 workflow](008-hosting.md#how-to-run-a-package). Record the local branch and starting commit here when work starts.

**Demo.** A returning listener can open [the same Player address](https://music.jedthompson.co.uk/), sign in with the dedicated listener account and find The Tide Tables without a development flag. Jed can tell which release is live and undo it.

## Before changing DNS

1. Identify the live Pages revision, DNS records, TTLs, existing certificate, [client metadata](../../../apps/player/session/oauth.ts) and [workflow](../../../.github/workflows/check.yml). Record exact rollback actions, owners and failure triggers. Avoid publishing a changed Pages fallback on the next push. Keep the known-good site and domain binding usable during the switch.
2. Confirm the three images and all 008A release blockers with the reviewer. Test a versioned rollout and return to the prior image on the cluster. Show the running digests and verify that rollback cannot replace either database. Keep application releases independent of Terraform applies. Keep PR checks unprivileged.
3. Check the [008F decision](../decisions.md#hosting-the-prototype) and the Pages HTML, assets and metadata. Once DNS points at the edge, enable the Player route with the existing HTTP-01 resolver. Allow a short interruption. Check trusted TLS, renewal configuration and the cluster responses at the original hostname. Keep DNS credentials off the proxy.

## Cutover and acceptance

- Change only the authorised Player DNS entry. Check replies through two independent resolvers and the served revision through the public hostname after the old TTL. Test a fresh browser and a browser with previously cached assets. Both should reach Catalogue after reload.
- Verify public `/client-metadata.json` returns 200 with `application/json`, no redirects and the exact prior client ID, root callback and listener scopes. Check sign-in, refresh, indexed search and sign-out. Confirm Artist still has a separate session. No test password, session token or callback query belongs in the evidence.
- Revert to the known-good route if TLS, metadata, sign-in or library access fails. Verify the restored site before diagnosing. Document expected DNS cache delay. Keep the fallback through the [008H observation window](008h-hosted-demo.md).
- Leave one reproducible release path for changes to each service. Verify [008C’s protected manual Pages fallback](008c-private-cluster.md#scope-and-acceptance) and automatic checks. Verify a normal change cannot publish two competing Player builds. Follow [GitHub’s custom domain guidance](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) when retiring Pages.

**Reviewer challenge and handoff.** Compare a cluster-served asset digest with the tested artefact and verify live Catalogue requests. A 200 from the existing Pages site alone proves neither. Leave Jed the release, rollback, DNS and renewal instructions, measured interruption and any issues for [008H](008h-hosted-demo.md).
