# 007E · Find a band and open its releases in Player

**Draft · requires [007C](007c-catalogue-api.md).** Use [007D](007d-discover-publishers.md) if verified. Follow the [007 orchestration guide](007-catalogue.md#how-to-orchestrate-one-package). Record the actual branch and starting commit here when agreed.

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
