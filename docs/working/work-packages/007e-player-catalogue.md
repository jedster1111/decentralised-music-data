# 007E · Find a band and open its releases in Player

**Complete.** Local branch `codex/007e-player-catalogue` starts at `6872949d3f9f70027c5e2a0811d9d39e39f7d62e` on [007D](007d-discover-publishers.md)'s `codex/007d-discover-publishers`. Use the [007C API](../../../apps/catalogue/api.md) with the verified discovery index. Follow the [007 orchestration guide](007-catalogue.md#how-to-orchestrate-one-package).

**Question.** Can a listener find an ATProto artist by name and browse their releases through the same public API another developer used?

## Scope

Use a configurable Catalogue address in [Player](../../../apps/player/App.tsx). Replace the fixed publisher heading and [singles browser](../../../apps/player/catalogue/ArtistRelease.tsx) in the local Catalogue demo with artist search, publisher selection and ordered release details. Show enough identity to distinguish two same-name results. Preserve the existing standalone experience when no local service is configured. Keep [Artist's direct reads](../../../shared/useCatalogue.ts) independent.

Keep [MusicBrainz search](../../../apps/player/search/CatalogueSearch.tsx), [playback](../../../apps/player/playback/Playback.tsx) and listener writes on their existing paths. Playback currently recognises only the test publisher's recording URIs. Limit the save-and-play demonstration to that publisher and make any wider browsing limits clear. Defer new account access, general playback routing and release saves.

## Demo and acceptance

1. Signed out, open the public library. Search for “tide”, select The Tide Tables and open *North Pier*. Compare the track URI and credits with 007C. Check browser requests to prove catalogue browsing used the service. Try an empty result and a retry after an outage.
2. Sign in to Artist as the verified test publisher. Publish a single and read it back. Once the API shows it, refresh Player and open the release. Sign in as the verified test listener and save its track. Read the save back and compare the exact recording URI and copied display details. A second visit shows it as saved.
3. Edit the recording title or link. After sync, compare the API and Player with the unchanged listener save. Verify existing direct playback lookup still follows the recording. Stop Catalogue. The library remains readable, existing MusicBrainz search still works and the catalogue failure is distinct from zero matches.

**Reviewer challenge.** Reuse [interop coverage](../../../interop/catalogue.test.js) for a duplicate save, stale results after switching artists, a missing track and an explicit credit. Check desktop and narrow layouts. Confirm the Artist app and existing standalone Player still work without Catalogue.

**Handoff.** Record the discovery mode used, real test addresses, observed sync delay, live versus offline checks and any limitations. Ask Jed whether a second client should receive [MusicBrainz results](007-catalogue.md#where-should-musicbrainz-fit) through Catalogue too.

## Try it locally

For a fresh checkout, [run Catalogue locally](../../running-catalogue.md). The following commands used the original development machine’s retained index with Tap stopped.

```sh
npm run catalogue -- serve .catalogue/discovery-review.sqlite
npm run dev
```

1. Open [Player with Catalogue](http://127.0.0.1:5174/?catalogue). If signed out, choose **Open public library**. Open **Artist catalogue** and search for “tide”. Choose The Tide Tables by DID and open *North Pier (Single)*. Compare the recording address and credits with a [direct HTTP lookup on loopback](../../../apps/catalogue/api.md#follow-a-release).
2. Open *Windowlicker (005 test release)*. The Tide Tables published it and Aphex Twin gets both credits. Try “Aphex” in artist search. Only indexed profiles can match.
3. Stop Catalogue with Ctrl+C and retry “tide”. The library stays open. Restart the same service and retry. The [standalone Player](http://127.0.0.1:5174/) can read singles directly with Catalogue stopped.

The `?catalogue` flag selects `http://127.0.0.1:8787` by default. To use another service, set `VITE_CATALOGUE_URL` to its origin before starting Player. This enables Catalogue even without the flag. Both options apply only in development. Production builds keep the direct reader.

For live publishing, replace `serve` with the [007D discovery setup](007d-discover-publishers.md#try-it-locally). Use a fresh pair for a new installation. In [Artist](http://127.0.0.1:5180/), sign in as `thetidetables.bsky.social` and [publish a single](../../running-catalogue.md#publish-a-single-and-save-it). In Player, sign in as `music-data-test.bsky.social` and reopen [the demo](http://127.0.0.1:5174/?catalogue) after the redirect. Find The Tide Tables and choose **Refresh releases** if needed. Open the new single and choose **Add to library**. Both publication and saving are public.

## Live trial · 23 December 2026

Player queried the retained [007D discovery index](007d-discover-publishers.md#review-and-handoff). Logs from the Player origin showed `/artists?q=tide` at 03:51:49 UTC, `/artist?did=…` at 03:51:53 and `/release?uri=…` at 03:51:59. *North Pier (Single)* led to *Loud Bark* with the [007C recording address and credits](007c-catalogue-api.md#checkpoint--23-december-2026). *Windowlicker* credited Aphex Twin. “Aphex Twin” found no profile.

The workstream lead checked both signed-in DIDs, used Artist to publish a single without links, verified the records on the publisher's PDS and chose **Refresh releases** in Player. Discovery ran with the `music-discovery-review` Compose project and `.catalogue/discovery-review.sqlite`. Timings measure submission in Artist to the local SQLite write.

| Change | Submitted (UTC) | Indexed (UTC) | Delay |
| --- | --- | --- | --- |
| Recording · Loud Bark (007 test) | 03:52:29.988 | 03:52:31.067 | 1.079 s |
| Release · Loud Bark (007 test single) | 03:52:29.988 | 03:52:31.074 | 1.086 s |
| Recording · Loud Bark (007 link test) with a [YouTube link](https://youtu.be/KTAQLbhdLYg) | 03:53:17.264 | 03:53:17.480 | 0.216 s |

The listener saved the track at 03:52:45 UTC. The public readback contained *Loud Bark (007 test)*, The Tide Tables, *Loud Bark (007 test single)* and the same recording AT URI as the release.

| Record | Public address |
| --- | --- |
| Release | `at://did:plc:ghxhnq7kuk2yazw23k3tnoau/uk.co.jedthompson.music.catalogue.release/3n5co4lwnad2w` |
| Recording | `at://did:plc:ghxhnq7kuk2yazw23k3tnoau/uk.co.jedthompson.music.catalogue.recording/3n5co4lwnac2w` |
| Listener save | `at://did:plc:jjo5byrotxycqwottwh2tlfd/uk.co.jedthompson.music.library.track/3n5co527t4k26` |

Player requested the new release at 03:52:38 UTC and reopened it at 03:53:21 after the edit. Player, the API and the publisher's PDS agreed on the new recording. The release and save kept their original CIDs. The listener save still had CID `bafyreiee7upgzs3jkqmppkqqy5phmw5fg3eiqbvw2s2kb5k4g5ledesvyi`.

### Catalogue outage

With Catalogue and Tap stopped, Player refreshed nine saved tracks and Artist refreshed three recordings. **Listen** on the new save followed the edited recording directly, showed the original save details and opened the YouTube embed. Actual playback was untested. A catalogue search failed with **Couldn’t read Catalogue** and a **Retry** button.

An existing development server returned HTML for MusicBrainz sample requests. Restarting both frontends with the same code restored the sample routes. With Catalogue and Tap still off, a full reload showed nine tracks. MusicBrainz search returned one *Bohemian Rhapsody* by Queen marked **In library** alongside the catalogue error. This used local samples. We didn't test the upstream MusicBrainz service. Standalone Player showed all three singles as saved, including the edited recording, and Artist read all three recordings.

Once Catalogue restarted, **Retry** repeated the failed search. The signed-in listener reopened the test single and saw **In library** with no add button. After signing out, the public library still led from “tide” to The Tide Tables and *North Pier (Single)*. “NobodyCalledThis007” returned no matches. During a second outage all nine tracks stayed visible. Restarting `serve` and choosing **Retry** restored browsing. The edited recording showed **In library** with no add or remove controls.

## Review and offline checks

The [HTTP reader](../../../apps/player/catalogue/catalogueApi.ts) validates the returned publisher, edition URI, recording addresses, track positions and credits. The [browser](../../../apps/player/catalogue/CatalogueBrowser.tsx) cancels superseded requests and clears dependent selections. Both catalogue views share [track preparation](../../../apps/player/catalogue/trackFromSingle.ts) and [save controls](../../../apps/player/catalogue/SaveTrack.tsx). The listener's repository remains the authority for duplicate checks and verification. No Lexicons changed.

The independent reviewer tested two same-name publishers with identical release keys in memory. Late artist and release responses left the new selection intact. A missing middle track kept its position. A repeated recording needed only one save. An explicit recording credit survived separately from the release credit. The browser withheld saves for another publisher's track on the test release and for the test recording on another publisher's release.

The review caught two test issues. A title assertion also matched a library row, so the [interop test](../../../interop/catalogue.test.js) now checks the selected edition heading. The standalone tests also isolate the configured API address from the developer's environment.

The reviewer passed all 94 focused tests with a custom `VITE_CATALOGUE_URL`. A separate reader check rejected 29 malformed identifiers and credits. `npm run check` passed formatting, lint, TypeScript, all 270 tests and both frontend builds. The Catalogue CLI and Tap observer also built separately. Publisher search worked at 1280 × 720 and 375 × 812 without horizontal overflow.

**Question for Jed.** Should a second client also get [MusicBrainz results through Catalogue](007-catalogue.md#where-should-musicbrainz-fit), or keep its own search working during an outage?
