# Music library prototype

Can a listener close the app that saved their music and see the same library in an independently built reader, starting with just their handle or DID?

## Handoff

**Milestone 2 complete.** Commits `ce1e3a0` and `1510ca1` cover public reads and the four published saves. The browser is read-only. [Run it](../README.md#run-the-local-library-browser) and load `music-data-test.bsky.social` to see the live library. The local examples appear by default. The [publisher](../scripts/publish.js) uses a temporary app password and is only for seeding the test account. The records already exist.

**Before milestone 3.** [App](../src/App.tsx) handles account lookup controls, [useLibrary](../src/useLibrary.ts) manages the viewed library and request cancellation, and [LibraryView](../src/LibraryView.tsx) handles display and search. Keep the signed-in session separate from the viewed library.

**Checked locally on Windows.** A fresh install with Node 24.13 passed `npm run check` and the offline seed preview. All 17 tests passed, including four [React interaction tests](../src/App.test.tsx) with simulated identity and repository calls covering search, retry, cancellation and out-of-order responses. The GitHub Actions workflow and live browser flow have yet to be verified after this refactor.

**Validation cases to revisit.** The generated validators accepted a whitespace-only artist name and a blank MusicBrainz ID made of spaces. They also accepted `2026-02-31T00:00:00Z`, which the display formatter rendered as 3 March. Discuss how to handle these cases before changing validation or the shared format.

## Milestone 3 · Manage a library in the browser

Can a listener find music, save it, correct a match and remove a save while keeping the rest of their library intact?

**Start with 3A · Sign in.** Talk through browser OAuth, local development setup and the permissions needed for the three test collections. Check what the host supports before settling the approach. Try signing in with the dedicated account, checking the signed-in DID, reloading and signing out. Keep public lookup available throughout. Make the signed-in account distinct from the library being viewed. This first experiment needs no public writes.

**Then test one save end to end.** Agree on a new public test item with Jed. Find it on MusicBrainz, save it, then load the account signed out and check that it appears alongside the original four. Try saving the same match again and check the original key and date survive. Start with one collection before extending the flow to the others.

**Edit and remove.** Correct a reference on the new test save and compare its AT URI, CID and save date before and after. Check the [draft’s conflict handling](library.md#how-clients-work-together) against a stale edit. Remove the new save and verify that the four originals remain. Discuss any concrete problems before changing the shared record format.

## What milestone 2 established

**Milestone 2A · Public reads working.** The [identity resolver](../src/identity.ts) checks handles against the DID document. The [reader](../src/repository.ts) pages through the three collections directly on the PDS. It uses the same validators and search as the local examples. A bad record produces a warning and a failed page stops the load.

**Verified.** In the browser, both `bsky.app` and `did:plc:z72i7hdynmk6r22z27h6tvur` reached `https://puffball.us-east.host.bsky.network` and returned three empty collections without signing in. All ten tests passed, as did type checking and the production build. [Simulated responses](../src/reader.test.ts) covered the four saves across multiple pages, invalid records, identity checks, web DIDs and failed reads.

**Milestone 2B · Four public saves published.** The Lexicons, examples and reader use `uk.co.jedthompson.music.library`. Only the namespace changed in the JSON files. The [seed script](../README.md#seed-the-dedicated-test-account) uses fresh TIDs stored locally for retries. All 13 tests and the browser build passed. Simulated writes covered readback, retries and mismatched identities.

**Before publishing.** The browser resolved the dedicated Bluesky test account by handle, then loaded it again directly by DID. Both reads reached the same PDS and returned zero artists, release groups and recordings in the test namespace.

**Milestone 2C · Verified in the browser.** After publication, fresh loads by `@music-data-test.bsky.social` and `did:plc:jjo5byrotxycqwottwh2tlfd` returned the same four AT URIs, CIDs and record values. The keys matched the publisher’s saved TIDs. All values matched the examples, including the three MusicBrainz IDs and the one save date on *In Rainbows*. *North Pier* remained unmatched. Searching for Queen returned only *Bohemian Rhapsody*. Radiohead was the only saved artist.

**Still open.** The publisher and reader share validation code. An independently implemented reader, live edits and removal, browser OAuth, live web DIDs and other hosting providers remain untested. The browser relies on cross-origin access and trusts the PDS responses.

## Later interoperability test

A developer starting with the library draft, Lexicons and public handle could try reconstructing the four saves without importing this project’s code. Record any assumptions they had to make. See the [decision notes](decisions.md) for why this can wait.
