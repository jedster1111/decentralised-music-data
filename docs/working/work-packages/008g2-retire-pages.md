# 008G2 · Retire the Player fallback on GitHub Pages

**Can we remove the second way to publish Player and still open the same public library and search Catalogue at [the existing URL](https://music.jedthompson.co.uk/)?** Keep the London release running throughout. A Pages cleanup by itself should cause no app rollout.

**Planned separately after [008G1](008g1-app-delivery.md).** This cleanup can wait until after [008H](008h-hosted-demo.md). Planning branch `codex/008g1-app-delivery-plan` starts at `70b7b28be6cd3d913bdd34f94ac65b731e75bab0`. Record a separate implementation branch and actual starting commit here when work begins. Follow the [008 handoff](008-hosting.md#how-to-run-a-package). No remote changes are authorised by this plan.

## Why retire it

The [fallback workflow](../../../.github/workflows/pages.yml) deploys the default build. It shows singles directly while [London Player](../../../apps/player/catalogue/catalogueApi.ts) searches Catalogue. Switching back would require DNS changes. [008G](008g-player-cutover.md#public-cutover--23-december-2026) saw both versions during cutover. Jed accepts losing the backup site during a cluster outage. Fix Player through the normal release path.

## Remove Pages and verify Player

1. Confirm a successful automatic Player release. Record its digest, a served script, the HTTPS status and the OAuth client ID, callback and scopes. Verify authoritative `music` DNS leads only to the London edge, including any IPv6 or alias records. Resolve any remaining [Pages DNS dependency](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site#removing-a-custom-domain) with Jed before releasing the binding. Leave shared domain verification and unrelated sites alone.
2. Remove this repository's Pages workflow and its [test expectations](../../../hosting/workflows.test.js). Update the [release guide](../../../hosting/README.md), [edge instructions](../../../hosting/kubernetes/edge/README.md) and [Catalogue guide](../../running-catalogue.md#browse-in-player). Preserve the local direct-read mode and the historical cutover evidence. No changes to builds, OAuth, DNS or cluster resources.
3. With Jed's approval, remove this repository's `music` binding and [disable its Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/deleting-a-github-pages-site). Check the repository settings and absence of a pending Pages deployment. Remove the dedicated environment only if unused and agreed. [Unpublishing alone](https://docs.github.com/en/pages/getting-started-with-github-pages/unpublishing-a-github-pages-site) leaves the site settings in place.
4. Verify the same London release, trusted HTTPS, script and metadata without redirects. Open the public library, search **tide** and find **The Tide Tables**. Confirm the cleanup merge passed checks and released no app. If a browser still shows **Singles**, record the URL, asset and DNS evidence before drawing conclusions.

The reviewer checks the site and DNS independently. Record the settings actually changed, checks, any remaining fallback references and the result in the [handoff](../implementation-plan.md). No sign-in, music writes or outage drill.
