# 008G2 · Retire the Player fallback on GitHub Pages

**Can we remove the second way to publish Player and still open the same public library and search Catalogue at [the existing URL](https://music.jedthompson.co.uk/)?** Keep the London release running throughout. A Pages cleanup by itself should cause no app rollout.

**In progress after [008G1](008g1-app-delivery.md).** Local `codex/008g2-retire-pages` starts at `9da60a44fd79ee24c43885d5e6c248913e96c7f6`. Follow the [008 handoff](008-hosting.md#how-to-run-a-package). Keep [008H](008h-hosted-demo.md) separate.

## Why retire it

The [fallback workflow](https://github.com/jedster1111/decentralised-music-data/blob/405e4e69fb0a0039f9a1a39d5a92db11e0e9af55/.github/workflows/pages.yml) deployed the default build. It shows singles directly while [London Player](../../../apps/player/catalogue/catalogueApi.ts) searches Catalogue. Switching back would require DNS changes. [008G](008g-player-cutover.md#public-cutover--23-december-2026) saw both versions during cutover. Jed accepts losing the backup site during a cluster outage. Fix Player through the normal release path.

## Remove Pages and verify Player

1. Confirm a successful automatic Player release. Record its digest, a served script, the HTTPS status and the OAuth client ID, callback and scopes. Verify authoritative `music` DNS leads only to the London edge, including any IPv6 or alias records. Resolve any remaining [Pages DNS dependency](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site#removing-a-custom-domain) with Jed before releasing the binding. Leave shared domain verification and unrelated sites alone.
2. Remove this repository's Pages workflow and its [test expectations](../../../hosting/workflows.test.js). Update the [release guide](../../../hosting/README.md), [edge instructions](../../../hosting/kubernetes/edge/README.md) and [Catalogue guide](../../running-catalogue.md#browse-in-player). Preserve the local direct-read mode and the historical cutover evidence. No changes to builds, OAuth, DNS or cluster resources.
3. With Jed's approval, remove this repository's `music` binding and [disable its Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/deleting-a-github-pages-site). Check the repository settings and absence of a pending Pages deployment. Remove the dedicated environment only if unused and agreed. [Unpublishing alone](https://docs.github.com/en/pages/getting-started-with-github-pages/unpublishing-a-github-pages-site) leaves the site settings in place.
4. Verify the same London release, trusted HTTPS, script and metadata without redirects. Open the public library, search **tide** and find **The Tide Tables**. Confirm the cleanup merge passed checks and released no app. If a browser still shows **Singles**, record the URL, asset and DNS evidence before drawing conclusions.

The reviewer checks the site and DNS independently. Record the settings actually changed, checks, any remaining fallback references and the result in the [handoff](../implementation-plan.md). No sign-in, music writes or outage drill.

## Before retirement · 24 December 2026

[Actions on `405e4e6`](https://github.com/jedster1111/decentralised-music-data/actions/runs/51468493797) passed both checks and published only Player. These are the SHA-256 digests from the [008G1 rollout](https://github.com/jedster1111/decentralised-music-data/pull/11) and the live HTTPS reads.

| Item | SHA-256 |
| --- | --- |
| Player image | `24455245ccfbf3a1cd3ca8363507c10662a2965659fada97b9181033b46e4477` |
| Flux Deployment | `78fc6449d746bae3b02711340050d8345297361853da6ed7e41e86e0f5c90de2` |
| `/assets/index-B0qd7tDK.js` | `a8139b97ae62fdd4a119745ff5ba5188cc50b30c58dbd637609fe0729cdc9343` |
| `/client-metadata.json` | `40e16ec6cd13f72c3eda901d1a60daf3a916412a290f8600f8faeb6aded70532` |

Player, the script and OAuth metadata returned trusted HTTPS 200 without redirects. The client ID was `https://music.jedthompson.co.uk/client-metadata.json` and the only callback was `https://music.jedthompson.co.uk/`. Scopes were `atproto`, create and delete for library tracks, releases and artists, and update for tracks only.

GitHub still had a workflow-backed site bound to `music.jedthompson.co.uk`. Both authoritative servers (`dns1` and `dns2.registrar-servers.com`) returned only A `209.38.163.203` with no AAAA or CNAME. The reviewer independently reproduced the DNS and HTTPS results and found The Tide Tables through [Catalogue](https://catalogue.jedthompson.co.uk/artists?q=tide).
