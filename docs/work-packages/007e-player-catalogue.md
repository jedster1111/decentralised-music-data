# 007E · Find a band and open its releases in Player

**Agreed.** Local branch `codex/007e-player-catalogue` starts at `6872949d3f9f70027c5e2a0811d9d39e39f7d62e` on [007D](007d-discover-publishers.md)'s `codex/007d-discover-publishers`. Use the [007C API](../catalogue-api.md) with the verified discovery index. Follow the [007 orchestration guide](007-catalogue.md#how-to-orchestrate-one-package).

**Question.** Can a listener find an ATProto artist by name and browse their releases through the same public API another developer used?

## Scope

Use a configurable Catalogue address in [Player](../../apps/player/App.tsx). Replace the fixed publisher heading and [singles browser](../../apps/player/catalogue/ArtistRelease.tsx) in the local Catalogue demo with artist search, publisher selection and ordered release details. Show enough identity to distinguish two same-name results. Preserve the existing standalone experience when no local service is configured. Keep [Artist's direct reads](../../shared/useCatalogue.ts) independent.

Keep [MusicBrainz search](../../apps/player/search/CatalogueSearch.tsx), [playback](../../apps/player/playback/Playback.tsx) and listener writes on their existing paths. Playback currently recognises only the test publisher's recording URIs. Limit the save-and-play demonstration to that publisher and make any wider browsing limits clear. Defer new account access, general playback routing and release saves.

## Demo and acceptance

1. Signed out, open the public library. Search for “tide”, select The Tide Tables and open *North Pier*. Compare the track URI and credits with 007C. Check browser requests to prove catalogue browsing used the service. Try an empty result and a retry after an outage.
2. Sign in to Artist as the verified test publisher. Publish a single and read it back. Once the API shows it, refresh Player and open the release. Sign in as the verified test listener and save its track. Read the save back and compare the exact recording URI and copied display details. A second visit shows it as saved.
3. Edit the recording title or link. After sync, compare the API and Player with the unchanged listener save. Verify existing direct playback lookup still follows the recording. Stop Catalogue. The library remains readable, existing MusicBrainz search still works and the catalogue failure is distinct from zero matches.

**Reviewer challenge.** Reuse [interop coverage](../../interop/catalogue.test.js) for a duplicate save, stale results after switching artists, a missing track and an explicit credit. Check desktop and narrow layouts. Confirm the Artist app and existing standalone Player still work without Catalogue.

**Handoff.** Record the discovery mode used, real test addresses, observed sync delay, live versus offline checks and any limitations. Ask Jed whether a second client should receive [MusicBrainz results](007-catalogue.md#where-should-musicbrainz-fit) through Catalogue too.

## Try it locally

Use Node 26 and `npm ci` at the repository root. To browse the retained discovery index with Tap stopped, run these commands in separate terminals.

```sh
npm run catalogue -- serve .catalogue/discovery-review.sqlite
npm run dev
```

1. Open [Player with Catalogue](http://127.0.0.1:5174/?catalogue). If signed out, choose **Open public library**. Open **Artist catalogue** and search for “tide”. Choose The Tide Tables by DID and open *North Pier (Single)*. Compare the recording address and credits with a [direct HTTP lookup](../catalogue-api.md#follow-a-release).
2. Open *Windowlicker (005 test release)*. The Tide Tables published it and Aphex Twin gets both credits. Try “Aphex” in artist search. Only indexed profiles can match.
3. Stop Catalogue with Ctrl+C and retry “tide”. The library stays open. Restart the same service and retry. The [standalone Player](http://127.0.0.1:5174/) can read singles directly with Catalogue stopped.

The `?catalogue` flag selects `http://127.0.0.1:8787` by default. To use another service, set `VITE_CATALOGUE_URL` to its origin before starting Player. This enables Catalogue even without the flag. Both options apply only in development. Production builds keep the direct reader.

For live publishing, replace `serve` with the [007D discovery setup](007d-discover-publishers.md#try-it-locally). Use a fresh pair for a new installation. In [Artist](http://127.0.0.1:5180/), sign in as `thetidetables.bsky.social` and [publish a single](../../README.md#publish-a-single-and-save-it). In Player, sign in as `music-data-test.bsky.social` and reopen [the demo](http://127.0.0.1:5174/?catalogue) after the redirect. Find The Tide Tables and choose **Refresh releases** if needed. Open the new single and choose **Add to library**. Both publication and saving are public.
