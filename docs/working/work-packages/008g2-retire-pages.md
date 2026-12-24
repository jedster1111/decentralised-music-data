# 008G2 · Retire the Player fallback on GitHub Pages

**Can we remove the second way to publish Player and still open the same public library and search Catalogue at [the existing URL](https://music.jedthompson.co.uk/)?** Yes. [The cleanup](#retirement-verified) published no app. London served the same Player before and after GitHub Pages was disabled.

**Complete · 24 December 2026.** Local `codex/008g2-retire-pages` starts at `9da60a44fd79ee24c43885d5e6c248913e96c7f6` after [008G1](008g1-app-delivery.md). [008H](008h-hosted-demo.md) remains separate.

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

GitHub still had a workflow-backed site bound to `music.jedthompson.co.uk`. Both authoritative servers (`dns1.registrar-servers.com` and `dns2.registrar-servers.com`) returned only A `209.38.163.203` with no AAAA or CNAME. The reviewer independently reproduced the DNS and HTTPS results and found The Tide Tables through [Catalogue](https://catalogue.jedthompson.co.uk/artists?q=tide).

**Try it signed out.** Open [Player](https://music.jedthompson.co.uk/), choose **Open public library**, expand **Artist catalogue**, enter **tide** and choose **Search Catalogue**. The in-app browser loaded `index-B0qd7tDK.js` and showed nine tracks, two releases and one artist. Search returned **The Tide Tables** (`did:plc:ghxhnq7kuk2yazw23k3tnoau`). The [old Singles view](008g-player-cutover.md#public-cutover--23-december-2026) did not recur. Its cause remains unknown.

## Cleanup candidate

**Review.** The implementer removed the manual workflow and its test expectations in `007dce0`. The reviewer checked the full diff, both HTTPS hashes and the release inputs. They flagged a misleading PR diff because GitHub squashed the two preceding merges. We prepared `codex/008g2-pages-cleanup` from GitHub's `405e4e69fb0a0039f9a1a39d5a92db11e0e9af55`. The reviewer cleared `fa38a23`, including the London release guide and historical links pinned to published revisions. All differences from the tested package tree were Markdown.

**Checks.** `npm run check` passed 295 tests and built both apps. All nine hosting tests, offline Kubernetes rendering and `git diff --check` passed. The release selector found no affected app against the public GHCR revisions, Player at `405e4e6` and Artist and Catalogue at `cc4430c`. The registry confirmed the Player digests above. The existing selectors and publication gates need no change. No new infrastructure or recurring charges. The [008G1 estimate](008g1-app-delivery.md#london-preparation-and-review--23-december-2026) remains about $30/month before usage and tax.

## Retirement verified

**No app release.** Jed approved publication, merge and site removal. [PR #12](https://github.com/jedster1111/decentralised-music-data/pull/12) passed [both checks](https://github.com/jedster1111/decentralised-music-data/actions/runs/51473768523). The squash merge `0a3804f` had the same tree as `fa38a23`. On [protected main](https://github.com/jedster1111/decentralised-music-data/actions/runs/51473992905) both checks passed again. Each app compared its promoted revision and skipped both build and publication. The three public Deployment digests and Player image digest stayed unchanged. We did not inspect pod identities.

**GitHub settings.** Once the workflow was gone its runs endpoint returned 404. Repository-wide Actions history showed no pending Pages run. The last Pages deployment was still the successful one from 23 December. We cleared this repository's custom domain, read back `cname: null`, then disabled the site (204). GitHub reported `has_pages: false` and the site endpoint returned 404. We kept the `github-pages` environment with its branch restriction and reviewer requirement. Historical notes and old deployments remain. Current workflows and operator guides have no Pages release path. DNS, domain verification, other sites and cluster resources were untouched.

**Live result.** Both authoritative servers still gave only the London IPv4 address. Trusted HTTPS returned 200 without redirects for Player, its script and metadata. Both hashes matched the table exactly. In a fresh signed-out in-app tab the same script loaded, the library showed nine tracks, two releases and one artist, and **tide** returned The Tide Tables with the same DID. The independent reviewer reproduced DNS, HTTPS, hashes and Catalogue results and found no blocker. No sign-in, music writes or outage drill. If London is down, new page loads can fail. [Recover through the normal release path](../../../hosting/README.md#pause-or-recover).
