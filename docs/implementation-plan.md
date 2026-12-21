# Music library prototype

Can a listener close the app that saved their music and see the same library in an independently built reader, starting with just their handle or DID?

## Next milestone · A hosted personal library

Can someone visit a URL and manage their own public music library without local setup? Prioritise this end-to-end test before adding features or changing the shared record format.

1. **Review the remaining [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) before hosting.** The browser bundles Zod 3 through AT Protocol OAuth. Oversized arrays can exhaust memory during validation. We haven't established whether an untrusted response can trigger this in our app. Check for an upstream fix and retest OAuth metadata validation and sign-in before upgrading.
2. **Choose hosting with Jed.** Compare cost, maintenance and portability. Serve `dist/` at `https://music.jedthompson.co.uk/` with public `/client-metadata.json` returning HTTP 200 and `application/json` without redirects. Check MusicBrainz identification expectations for browser clients before widening access.
3. **Deploy with the test account first.** Aim to automate deployment after [CI checks](../.github/workflows/check.yml) pass. Verify hosted sign-in, live search and repository operations before widening access. Agree on a test item with Jed before making public changes.
4. **Support other listeners.** Use the authenticated account’s DID throughout, including [publication](../src/library/publishSave.ts) and [write verification](../src/library/writeChecks.ts). Test switching accounts and ensure pending operations cannot affect another listener. Explain public visibility before the first save. Keep seed and migration scripts restricted to the test account.
5. **Verify the full journey.** From the deployed URL, sign in with another account, search, save a track, close the browser, return and find it, change its release and remove it. Check live artist and release searches and permissions too. Record what was verified against the live services.

## Handoff

**Hosted OAuth prepared.** The production build generates client metadata from the requested scopes. The AT Protocol browser client parsed the built file over a local Vite preview. Tests cover the hosted URL, local loopback and rejection of other origins. `npm run check` passed with 131 tests and the production build. DNS, deployment, live sign-in and session restoration on the subdomain remain unverified.

**Production search UI still hidden.** [App.tsx](../src/App.tsx) renders the catalogue only in development. Enable and check the production UI before testing hosted search and new saves. The earlier direct search test exercised the function separately.

**Direct MusicBrainz search.** Production builds and `npm run dev:live` call MusicBrainz from the browser. Vite still serves samples and recording mode. A temporary static page using the production search function returned 7 artist matches for Radiohead, 16 tracks for *Nude* and 3 releases for *In Rainbows*, each with the expected first suggestion. Four HTTP 503s across the track and release searches required manual retries. A repeated artist search used the cache during backoff. The browser could read the error body but did not report the rate-limit zone. No signed-in UI, hosted origin or repository changes were tested. `npm run check` passed with 128 tests and the production build. Cross-tab behaviour was simulated.

**Dependency review (20 December 2026).** A clean `npm ci` and `npm run check` passed on Windows with Node 26.15.1 and npm 12.2.3, including generation, 126 tests and the production build. The scoped minimatch 11.0.19 override cleared all four moderate findings. The affected copy came through Lexicon generation and was absent from the browser build. Neither dependency appeared in the catalogue search handler.

All 20 remaining high findings trace to the [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) affecting Zod 3.25.76 in the browser OAuth bundle. In an isolated install with Zod 4.6.6, loopback client metadata parsed, but passing the validation error for empty authorization server metadata to `OAuthResolverError.from` threw a TypeError reading `cause.errors[0]`. Zod 3 reported the missing issuer. [AT Protocol PR #6145](https://github.com/bluesky-social/atproto/pull/6145) addresses this incompatibility. Retest sign-in when a release includes it. Live OAuth and the updated GitHub workflow remain untested.

**One in-memory library.** [useSession](../src/session/useSession.ts) supplies an account with a DID, OAuth scope and authenticated fetch. [useLibrary](../src/library/useLibrary.ts) loads the saves once for browsing and search. **Refresh library** picks up changes from other apps. A failed refresh leaves the previous data visible and pauses changes until retry. Skipped records prevent adding and editing until a complete refresh.

**Checked offline.** `npm run check` passed 124 tests and the production build. Simulated sessions covered unavailable permissions, search without another repository read, failed refresh and retry, and preventing overlapping refreshes and writes. Duplicate checks, edits, removal, delayed writes and preservation of unrelated saves passed. Live sign-in and public changes were not attempted.

**One library per session.** [Sign in](../README.md#run-locally) to load the dedicated account automatically. **Refresh library** reloads all three collections. Signing out closes the library and search together. The example viewer, account lookup and separate review page have been retired. Earlier milestone notes describe the UI at the time.

**Checked offline.** `npm run check` passed all 123 tests and the production build. Simulated sessions covered automatic loading, sign-out during a read, a mismatched library DID, refresh retries and a slow read overlapping a verified save. The new flow has not been tried with live OAuth or a live repository.

**Artists implemented locally.** Try artist search with Queen and Radiohead. Artists use the same membership checks, duplicate prevention, retry and confirmed removal as releases. Existing sessions may need fresh grants. Agree on a test item with Jed before any public change.

**Checked locally.** `npm run check` passed 123 tests and the production build. Loopback requests found Queen and Radiohead by partial name and rejected a missing name and missing search headers. Simulated tests covered the upstream query, malformed results, same-name artists, older grants and adding and removing Radiohead while preserving both track and release credits. Live MusicBrainz artist results, sign-in grants and public artist writes remain unverified.

**Local catalogue search.** [Search modes](../README.md#run-locally) are available through the dev server. The default searches 23 recordings, two release groups and two artists plus captured pages. Use `npm run dev:live` for live verification. Library reads and public writes still use the PDS.

**Checked locally.** `npm run check` passed 119 tests and the production build. A loopback Vite check covered partial track and release queries, artist-only search, rejection of missing request headers and title requirements in both network modes. Simulated responses exercised capture, reload, deduplication and failed searches. Live capture, live results and public changes were not attempted.

**Releases implemented locally.** Try the release flow with *In Rainbows*. Search, preview, membership, creation and confirmed removal use the release group ID. The test account already has this release. Use its preview to inspect membership and agree on a new test item before any live write.

**Checked offline.** `npm run check` passed all 115 tests and the production build. The separate track review page built too. A simulated account with *Nude* linked to *In Rainbows* could add and remove the album while keeping the track and its association. Tests also covered an intervening save, track-only permissions, incomplete reads, invalid group results and the shared search cooldown. Two live release searches returned HTTP 503. Live results, broader sign-in grants and public release writes remain unverified.

**Write checks.** [useLibraryWrites](../src/library/useLibraryWrites.ts) allows one change at a time. The app checks the affected collection directly on the PDS before writing and reads it back afterwards. These reads can also reveal changes made by other apps.

**Later review.** Compare the three collection implementations and revisit how listeners find, browse and manage music, keeping record inspection available on demand.

**Deferred.** A listener who saved the wrong song can remove it and save the intended one. Revisit identifying an existing unmatched save when manual entry or imports give us a concrete case. Leave recording replacement, custom save dates and the independent reader for later.

**Checked offline.** All 108 tests and the production build passed via `npm run check`. The separate review page also built. Simulations covered refreshing in both directions, signing out with your library open, a slow lookup after a verified save, an edit during removal, incomplete reads and an occupied retry address. A full lookup reports warnings across all collections, so any warning pauses new track saves until a successful track check. Live sign-in and writes were not exercised in this pass.

**Track removal.** Remove a saved track from its expanded library entry with inline confirmation. All 102 offline tests and the production build passed via `npm run check`. Simulations covered cancellation, unmatched tracks, duplicate saves, open search results, missing permission, incomplete reads, stale and concurrent changes, a lost response and a fresh key after removing a delayed save.

**Browser check.** The signed-in test session showed create, update and delete grants for tracks. After fixing a CSS conflict, we verified the white **Confirm removal** label on red for *Nude* and chose **Cancel**. No deletion was sent during this check. Live deletion and conflict handling against the PDS remain unverified.

**One-click release edits.** Search results show the saved release and offer a public change button when the selection differs. Preview is optional. Duplicate saves show separate addresses and actions. All 93 offline tests and the production build passed via `npm run check`. Simulated edits now run with the preview closed. Opening and closing it, changing selections and returning to the original release sent no writes. Live authorisation and editing remain untested.

**Track release edits ready for live testing.** Change a saved track’s release from a matching search preview. The app requests track update permission alongside create. All 92 offline tests and the production build passed via `npm run check`. A simulated *Nude* edit used a title-only single from the stored search response. It preserved the address, date, extra track fields and catalogue IDs and verified a changed CID after a lost response. Tests also covered clearing the release, duplicate saves, incomplete checks, stale previews, concurrent edits and protected release metadata. No live sign-in or public edit attempted. The new grant, live release group ID and PDS conflict handling remain unverified. Changing the recording match itself and removing a save remain open.

**Library reads.** Browsing and search membership use [LibraryReader](../src/library/LibraryReader.ts). [LibraryReaderContext](../src/LibraryReaderContext.ts) selects the PDS reader for both browser pages. All 83 offline tests and the production build passed via `npm run check`. A test substituted an in-memory reader for browsing and search and verified that publishing still checked the simulated PDS before and after creation. No live reads or writes were tried in this pass. The interface still assumes whole collections fit in memory.

**One-click track saves.** The main search now offers **Add to library** with an optional preview. The sample review page stays read-only. All 82 offline tests and the production build passed via `npm run check`. Simulated saves covered release choice and omission, double clicks, a late duplicate, incomplete checks, sign-out during a recheck, retry after reordering, and updating the displayed tracks only for the signed-in account. No additional public record was created. The one-click flow has not been tried against a live PDS.

**First browser write verified.** With Jed’s approval we published Radiohead’s *Nude* from *In Rainbows* at key `3n54hdyhr4s2k`, saved `2026-12-20T16:35:23.431Z`, CID `bafyreidzf6u4vpodjgmj63jbdiyvorhpamajj55wtni3xpqdl5triubto4`. The in-memory draft had cleared. A temporary local page restored the reviewed record and used the app’s session, publish button, duplicate check, create request and public readback. We removed that page afterwards. A fresh public lookup by handle showed all five saves. MusicBrainz returned 503 on repeat search, so we used the review page’s stored result against the live library. Choosing the single showed **In library**, the same album, date, URI and CID and no preparation button. The browser session stayed signed in. An uninterrupted main-page publish and live concurrent saves remain untested.

**Signed-in preparation verified.** The browser showed the test DID and create-only track grant. The public library showed the original one artist, one release and two tracks. MusicBrainz returned HTTP 503 twice for *Weird Fishes/Arpeggi*. Searching for Radiohead’s *Nude* returned 16 results. We prepared the 2007 *In Rainbows* match (255386 ms, key `3n54hdyhr4s2k`) with artist, recording and release group IDs. It remains unpublished pending Jed’s review. The in-memory draft is lost on reload.

**First browser write ready for review.** The main search page can publish a prepared track with the dedicated test account. The sample review page remains preparation-only. All 79 offline tests and the build passed via `npm run check`. Simulated requests covered the reviewed payload, repeated clicks, a late match, incomplete reads, lost responses, delayed visibility, same-key retry and changed contents at the draft address. No browser write attempted. Review a fresh *Weird Fishes/Arpeggi* studio draft with Jed before publishing. Live creation, signed-out readback of five saves and repeat-save behaviour are still unverified.

**Public migration complete.** The [read-only preview](test-account.md#migrate-the-original-public-saves) found exactly the four original records and empty release and track collections. It proposed one artist update, three creates and three deletes. All 72 offline tests and the build passed via `npm run check`. Simulated writes covered the commit guard in the request, readback, retry with either key mapping and refusal of changed or partial input. The public batch succeeded and the seed mapping now uses release and track with all four original keys. A fresh read found exactly the four current examples and no legacy records. Signed-out browser loads by handle and DID showed one artist, one release and two tracks. Filtering by Queen and opening the track confirmed its new URI and CID. A live concurrent edit was not tested.

**Manual refactor checks.** Searching local examples for Queen returned only *Bohemian Rhapsody*. Loading by handle cleared the filter and showed the earlier Radiohead artist. The review page distinguished the studio and live performances. Choosing the *Nude* single then no release preserved the recording ID and 255386 ms. MusicBrainz returned HTTP 503 for *Weird Fishes/Arpeggi* and *Nude*. The cooldown and manual retry worked. Live results, sign-in and signed-in preparation remain unverified in this pass.

**Library and membership refactor.** LibraryLookup handles the account form. [Display helpers](../src/library/display.ts) supply the same text for labels and library search. Ranking still uses the shared credit formatter. The preparation button and recheck now share [one membership rule](../src/library/membership.ts). Five new tests cover distinct saves, repeated IDs, partial reads, nested IDs and catalogue boundaries. All 70 offline tests and the production build passed via `npm run check`. The review page built separately. Live search, sign-in and preparation were not exercised.

**Component split.** The session panel, shared library label, search result list, save previews and cooldown hook now live in their own feature files. Search order still survives a new submission. Pagination and preview selection reset with the list. Both rounds of `npm run check` passed all 65 offline tests and the build. The review page built separately. Live search, sign-in and preparation were not exercised.

**Search readability pass.** Search and membership checks now have explicit states. Only a complete check can carry a prepared save. [Parsing](../src/search/musicbrainz.ts), [release selection](../src/search/releases.ts), [ranking](../src/search/ranking.ts) and requests are separate. All 65 offline tests and the production build passed via `npm run check`. New tests cover edition counting versus picker grouping, late results after hiding a preview, blank submissions and known matches during partial reads. The review page also built separately. No function in `src/search` scored above 10. Live search, sign-in and preparation remain unverified in this pass.

**Readability pass.** [Code organisation and checks](../README.md#keep-changes-readable) cover the new folders and ESLint limits. All 61 tests and the production build passed via `npm run check`. A new reader test verifies that a duplicate address on a later page keeps the first valid save. The review page built separately and the offline seed preview warned about provisional keys as expected. Live search, browser sign-in and preparation were not exercised in this pass.

**3B recognition experiment.** The [track draft](library.md#recognising-a-saved-track) now supports `durationMs`, `version` and one optional `release`. All 60 tests and the build passed via `npm run check`. Tests cover invalid metadata, selection across sorting, grouping editions, omitting a release, preserving the choice during preparation and recognising an existing save on another release.

**Browser check with local results.** On the retired review page, the studio preview included the *In Rainbows* release group ID. Choosing the *Nude* single preserved 255386 ms and displayed 4:15. The offline comparison distinguished both *Weird Fishes/Arpeggi* performances. The live performance uses a sample version description. The stored *Nude* results lack release group IDs, so selections retain titles only. Live MusicBrainz search returned HTTP 503. A live search with release IDs and signed-in track preparation are still unverified. No browser writes were added.

**3B catalogue IDs.** Local records now use `catalogueIds` strings. All 55 tests and the production build passed via `npm run check`. The offline seed preview left the original keys intact. Tests cover opaque IDs with colons, invalid IDs and matching only full track IDs across catalogues. In the browser, the local studio preview showed separate Radiohead and recording IDs. The public artist still displays as **Earlier format** and will need a field change during any future public migration. No public records changed.

**3B structured credits.** `npm run check` passed all 52 tests and the production build. The offline seed preview showed artist references for Radiohead and Queen, plus a name-only credit for The Tide Tables. Offline tests cover collaboration and featured credits, missing and malformed IDs, more than one catalogue per artist, individual artist ranking and joining text. The earlier sample searches lacked nested artist IDs. Live multi-artist import remains unverified.

**Checked after the rename.** `npm run check` passed all 47 tests and the production build. The offline `npm run seed` preview preserved the existing keys file and warned about provisional keys. In the browser, local examples showed one artist, one release and two tracks. **View my library** showed only the artist. The restored session displayed the old recording grant and correctly reported missing track permission. A new track grant and the public migration remain untested.

**3B local collection rename.** Prepare a track save on `127.0.0.1:5173`. The local reader now checks only `artist`, `release` and `track`. The four public saves and original seed keys have not been migrated. Only Radiohead is in a collection the new reader checks. The previous recording permission cannot authorise track creation. There is no browser write action.

**Before the rename.** MusicBrainz returned repeated HTTP 503s. The retired review page used the earlier studio match and the Queen example. The live test account showed **In library** for Queen and **Prepare save** for Radiohead. Jed reviewed the unpublished `recording` draft for *Weird Fishes/Arpeggi* (key `3n52mqeeh6s2i`, date `2026-12-19T23:06:27.791Z`). That draft is obsolete. Prepare a fresh `track` draft for review before any publication. The combined live search and preparation flow remains unverified.

**Simulated reads.** Tests cover a different viewed library, multiple matching addresses, incomplete pages, skipped records, identity-only sessions, a new match on recheck, distinct studio and live IDs, draft stability across sorting, discard and sign-out. Review the live Radiohead preparation with Jed before considering any write. A separate client could still save after the last check. Recovery after an uncertain write remains open.

**Test recording.** An earlier signed-out search on port 5174 found Radiohead’s *Weird Fishes/Arpeggi* on *In Rainbows* (2007, 5:18, `f74b48a6-5a60-4b5a-864d-3ecb7e983c31`). The *From the Basement* performance (5:40, `c01875b4-0928-41e8-9002-a6dba4f4fe2e`) had identical preview text and a different ID. A third match on *Greatest Hits* also lasted 5:18. Identical titles and durations alone cannot establish identity.

**Search results.** MusicBrainz returned intermittent HTTP 503s. The current search requests up to 100 recordings on official releases and shows ten at a time. Suggested order put the 2007 recording of [Nude](../src/search/nude.test.json) first out of 16 (originally tenth). For [Where Is My Mind?](../src/search/pixies.test.json), the 1988 *Surfer Rosa* recording (`d201070b-ff15-49ce-877b-f91032617faf`) moved from 77th to first out of 86. We checked the full Pixies response offline and kept three contrasting matches for tests. The ranking may favour frequently reissued music and cannot see beyond the first 100. The latest official-only ranking for *Weird Fishes/Arpeggi* remains unverified.

**Offline checks.** Tests cover shared requests, cache expiry, backoff and manual retries, malformed results, artist credits, punctuation, switching order with a preview open and showing more matches without extra requests.

**3B permission test verified live.** Bluesky summarised the request as “Publish changes”. Expanding Repository showed only Create for the recording collection. After approval, [browser sign-in](../README.md#run-locally) reported exactly `atproto repo:uk.co.jedthompson.music.library.recording?action=create` for the test DID, including after reload. All 22 tests passed. No writes were attempted, so PDS enforcement remains untested. Jed chose Radiohead’s *Weird Fishes/Arpeggi* for the later save experiment.

**Milestone 3A complete.** The initial sign-in requested only `atproto`. [useSession](../src/session/useSession.ts) checks the dedicated account DID independently of the original library view. The browser still makes no repository writes. The four public saves already exist.

**Verified live on 127.0.0.1:5173.** Cancelling at Bluesky returned to the app. After Jed signed in, the app showed `did:plc:jjo5byrotxycqwottwh2tlfd` and restored the session on reload. **View my library** loaded all four saves. Looking up `bsky.app` kept the signed-in DID unchanged. Signing out left that library visible. After reloading, the app stayed signed out and public lookup by test handle returned the same four items.

**Checked locally for 3A.** All 21 tests passed, including simulated cancellation, wrong-account rejection, restoration failure and sign-out. Live token expiry and cross-tab behaviour remain untested.

**Validation cases to revisit.** The generated validators accepted a whitespace-only artist name and a blank MusicBrainz ID made of spaces. They also accepted `2026-02-31T00:00:00Z`, which the display formatter rendered as 3 March. Discuss how to handle these cases before changing validation or the shared format.

## Milestone 3 · Manage a library in the browser

Can a listener find music, save it, correct a match and remove a save while keeping the rest of their library intact?

**Test one save end to end.** Agree on a new public test item with Jed. Find it on MusicBrainz, save it, then verify the public record independently and check that it appears alongside the original four. Try saving the same match again and check the original key and date survive. Start with one collection before extending the flow to the others.

**Edit and remove.** Correct a reference on the new test save and compare its AT URI, CID and save date before and after. Check the [draft’s conflict handling](library.md#how-clients-work-together) against a stale edit. Remove the new save and verify that the four originals remain. Discuss any concrete problems before changing the shared record format.

## What milestone 2 established

**Milestone 2A · Public reads working.** The [identity resolver](../src/reader/identity.ts) checks handles against the DID document. The [reader](../src/reader/repository.ts) pages through the three collections directly on the PDS. It uses the same validators and search as the local examples. A bad record produces a warning and a failed page stops the load.

**Verified.** In the browser, both `bsky.app` and `did:plc:z72i7hdynmk6r22z27h6tvur` reached `https://puffball.us-east.host.bsky.network` and returned three empty collections without signing in. All ten tests passed, as did type checking and the production build. [Simulated responses](../src/reader/reader.test.ts) covered the four saves across multiple pages, invalid records, identity checks, web DIDs and failed reads.

**Milestone 2B · Four public saves published.** The Lexicons, examples and reader use `uk.co.jedthompson.music.library`. Only the namespace changed in the JSON files. The [seed script](test-account.md#seed-the-dedicated-test-account) uses fresh TIDs stored locally for retries. All 13 tests and the browser build passed. Simulated writes covered readback, retries and mismatched identities.

**Before publishing.** The browser resolved the dedicated Bluesky test account by handle, then loaded it again directly by DID. Both reads reached the same PDS and returned zero artists, release groups and recordings in the test namespace.

**Milestone 2C · Verified in the browser.** After publication, fresh loads by `@music-data-test.bsky.social` and `did:plc:jjo5byrotxycqwottwh2tlfd` returned the same four AT URIs, CIDs and record values. The keys matched the publisher’s saved TIDs. All values matched the examples, including the three MusicBrainz IDs and the one save date on *In Rainbows*. *North Pier* remained unmatched. Searching for Queen returned only *Bohemian Rhapsody*. Radiohead was the only saved artist.

**Still open.** The publisher and reader share validation code. An independently implemented reader, live edits and removal, live web DIDs and other hosting providers remain untested. The browser relies on cross-origin access and trusts the PDS responses.

## Later interoperability test

A developer starting with the library draft, Lexicons and public handle could try reconstructing the four saves without importing this project’s code. Record any assumptions they had to make. See the [decision notes](decisions.md) for why this can wait.
