# Music library prototype

Can a listener close the app that saved their music and see the same library in an independently built reader, starting with just their handle or DID?

## Handoff

**3B search cooldown.** All 35 tests and the build passed. Simulated time verified the button countdown, manual retries, increasing waits up to 60 seconds, longer Retry-After values and reset after a successful upstream response. No live searches were made for this change.

**3B official-release search.** The browser now requests up to 25 matches with `status:official` and shows an official appearance first when available. All 34 tests and the build passed. Both upstream checks for Radiohead returned HTTP 503. The local cooldown blocked an early submission. The filtered count and position of the intended recording remain unverified. No changes to caching or publishing.

**3B search diagnosis.** The full Radiohead query returned HTTP 503 with a busy message. After the cooldown, a single diagnostic request for 25 results reported 108 matches. All 25 scored 100. Two recordings listed *In Rainbows* at positions 11 (`ecee0780-e1ea-4f3a-9766-8cc77c3e3329`) and 22 (`f74b48a6-5a60-4b5a-864d-3ecb7e983c31`, the intended match). Earlier the intended match appeared first. At that point the browser requested ten, preserved order and showed the total when available. Search failures report the upstream HTTP status and JSON error separately from local cooldowns. All 33 tests and the build passed.

**3B search display refinement.** Results keep MusicBrainz order. Each shows a recording note, duration and first release year when available. Within a result, show the first release title that isn't marked as a compilation when possible. Expand the remaining distinct titles locally. Release types describe the release and don't establish which version was recorded.

**Verification limits.** The earlier Radiohead results showed a second 5:18 match on *Greatest Hits* with a different ID. Duration alone would still leave ambiguity offline. Fresh searches for Radiohead’s *Weird Fishes/Arpeggi*, New Order’s *Blue Monday* and Jeff Buckley’s *Hallelujah* returned unavailable responses. The revised layout was checked in the browser with simulated Radiohead data. Live release-group labels and a broader comparison remain unverified.

**3B recording search and preview verified.** A single signed-out [search](../README.md#preview-a-recording) on port 5174 returned ten matches. The first was the 5:18 *In Rainbows* recording (`f74b48a6-5a60-4b5a-864d-3ecb7e983c31`). Previewing it and the 5:40 *From the Basement* performance (`c01875b4-0928-41e8-9002-a6dba4f4fe2e`) left the four local examples intact. The browser has no write path. No key or date is allocated.

**Open question.** Search shows release and performance details. Both previews have identical titles and credits and differ only by recording ID. An offline reader using the current display fields cannot tell the performances apart. Discuss this before changing the draft.

**Checks.** All 30 tests and the build passed. Offline tests cover duplicate requests, cache expiry, spacing, failure cooldowns, malformed candidates, artist credits and preview without another fetch. Live throttling was deliberately left untested. Search is development-only. OAuth still uses port 5173.

**3B permission test verified live.** Bluesky summarised the request as “Publish changes”. Expanding Repository showed only Create for the recording collection. After approval, [browser sign-in](../README.md#try-browser-sign-in) reported exactly `atproto repo:uk.co.jedthompson.music.library.recording?action=create` for the test DID, including after reload. All 22 tests passed. No writes were attempted, so PDS enforcement remains untested. Jed chose Radiohead’s *Weird Fishes/Arpeggi* for the later save experiment.

**Milestone 3A complete.** The initial sign-in requested only `atproto`. [useSession](../src/useSession.ts) checks the dedicated account DID independently of [useLibrary](../src/useLibrary.ts). The browser still makes no repository writes. The four public saves already exist.

**Verified live on 127.0.0.1:5173.** Cancelling at Bluesky returned to the app. After Jed signed in, the app showed `did:plc:jjo5byrotxycqwottwh2tlfd` and restored the session on reload. **View my library** loaded all four saves. Looking up `bsky.app` kept the signed-in DID unchanged. Signing out left that library visible. After reloading, the app stayed signed out and public lookup by test handle returned the same four items.

**Checked locally for 3A.** All 21 tests passed, including simulated cancellation, wrong-account rejection, restoration failure and sign-out. Live token expiry and cross-tab behaviour remain untested.

**Validation cases to revisit.** The generated validators accepted a whitespace-only artist name and a blank MusicBrainz ID made of spaces. They also accepted `2026-02-31T00:00:00Z`, which the display formatter rendered as 3 March. Discuss how to handle these cases before changing validation or the shared format.

## Milestone 3 · Manage a library in the browser

Can a listener find music, save it, correct a match and remove a save while keeping the rest of their library intact?

**Test one save end to end.** Agree on a new public test item with Jed. Find it on MusicBrainz, save it, then load the account signed out and check that it appears alongside the original four. Try saving the same match again and check the original key and date survive. Start with one collection before extending the flow to the others.

**Edit and remove.** Correct a reference on the new test save and compare its AT URI, CID and save date before and after. Check the [draft’s conflict handling](library.md#how-clients-work-together) against a stale edit. Remove the new save and verify that the four originals remain. Discuss any concrete problems before changing the shared record format.

## What milestone 2 established

**Milestone 2A · Public reads working.** The [identity resolver](../src/identity.ts) checks handles against the DID document. The [reader](../src/repository.ts) pages through the three collections directly on the PDS. It uses the same validators and search as the local examples. A bad record produces a warning and a failed page stops the load.

**Verified.** In the browser, both `bsky.app` and `did:plc:z72i7hdynmk6r22z27h6tvur` reached `https://puffball.us-east.host.bsky.network` and returned three empty collections without signing in. All ten tests passed, as did type checking and the production build. [Simulated responses](../src/reader.test.ts) covered the four saves across multiple pages, invalid records, identity checks, web DIDs and failed reads.

**Milestone 2B · Four public saves published.** The Lexicons, examples and reader use `uk.co.jedthompson.music.library`. Only the namespace changed in the JSON files. The [seed script](../README.md#seed-the-dedicated-test-account) uses fresh TIDs stored locally for retries. All 13 tests and the browser build passed. Simulated writes covered readback, retries and mismatched identities.

**Before publishing.** The browser resolved the dedicated Bluesky test account by handle, then loaded it again directly by DID. Both reads reached the same PDS and returned zero artists, release groups and recordings in the test namespace.

**Milestone 2C · Verified in the browser.** After publication, fresh loads by `@music-data-test.bsky.social` and `did:plc:jjo5byrotxycqwottwh2tlfd` returned the same four AT URIs, CIDs and record values. The keys matched the publisher’s saved TIDs. All values matched the examples, including the three MusicBrainz IDs and the one save date on *In Rainbows*. *North Pier* remained unmatched. Searching for Queen returned only *Bohemian Rhapsody*. Radiohead was the only saved artist.

**Still open.** The publisher and reader share validation code. An independently implemented reader, live edits and removal, live web DIDs and other hosting providers remain untested. The browser relies on cross-origin access and trusts the PDS responses.

## Later interoperability test

A developer starting with the library draft, Lexicons and public handle could try reconstructing the four saves without importing this project’s code. Record any assumptions they had to make. See the [decision notes](decisions.md) for why this can wait.
