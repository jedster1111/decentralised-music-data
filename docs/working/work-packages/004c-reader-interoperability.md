# 004C · Read the same North Pier save in three clients

> Since [006](006-player-artist.md#earlier-apps), the comparison runs against Player and MCP. The three-client results below describe the original experiment.

**Complete and independently reviewed.** Local branch `codex/004c-reader-interoperability` starts at `3925487ea64d920fd17c4004129179ef2db355d9` on the 004B branch. [Run the comparison](#try-it-offline) or jump to [the results](#what-survived). Jed approved merging 003 through 004C into local `main`. The shared format remains open.

## The listener's demo

I saved the studio recording of *North Pier* from *Low Water*. Can I see it in the library manager, ask the Music Library MCP server what I saved and select it in Side A, even if the band's catalogue is offline? Show me the same listener save address and the band's recording A in all three. Add an exact MusicBrainz recording ID and swap the order of the two identifiers. What changes for me?

[004B](004b-distributor-change.md#browser-checks) showed why the band's address is useful when a distributor changes. [004A](004a-artist-catalogue.md#listener-reference-check) found that all three existing readers drop the entire save when that address appears in `catalogueIds`. Test the [proposed one-list design](../artist-catalogue.md#one-list-of-recording-identifiers) offline before deciding whether to change the shared format.

## Give all three readers the same records

Use one set of simulated repository responses through the clients' own read paths. Start with the confirmed track value in [004B's fixtures](../../../demos/north-pier/fixtures.js). Use the existing test account's DID in the simulated listener envelope so the account checks stay intact. Keep the same save URI across variants. Share test data and expected results, keeping each reader independently implemented and buildable.

| Case | What to verify |
| --- | --- |
| [Original title and credit](../../../examples/library/track/3jzfcijpj2z2c.json) only | The save stays visible and unmatched. Identical text cannot establish A. |
| A alone | All three retain the save and the exact recording URI without contacting the band. The anniversary remaster B remains distinct. |
| Conventional IDs alone, then mixed with A in either order | Use a synthetic MusicBrainz ID that identifies A exactly. Preserve unfamiliar domain IDs, including case and extra colons in their suffixes. Order changes neither membership nor discovery. |
| A and B on separate saves | Each exact URI finds only its own save. Keep both listener addresses. A MusicBrainz ID [shared across masters](../artist-catalogue.md#matching-across-catalogues) cannot tell them apart. Demonstrate that ambiguity separately. |
| Wrong or malformed references, alone and beside a valid ID | Try a distributor's audio URI, an unrelated record, a handle instead of a DID and a missing key. None establishes a recording match. Compare retained saves, skipped records and warnings. Keep neighbouring valid saves readable. |
| An artist, release, credit or nested release containing a recording URI | Existing validation still applies. Only a track's top-level `catalogueIds` participates in this experiment. |

For this trial, use DID-based record addresses in the illustrative `example.music.recording` collection. Include another fictional artist to catch hard-coded band names or keys. This collection name is provisional. A syntactically valid address alone cannot verify who made the music. Bring any disagreement over keeping or skipping a mixed invalid save to Jed with the actual example and its consequences.

## What each client must demonstrate

- **Manager.** Exercise [repository reads](../../../apps/player/reader/repository.ts), [display](../../../apps/player/library/LibraryView.tsx) and the [membership index](../../../apps/player/library/membership.ts). Inspect the recording reference without treating `at` as a catalogue domain. A valid mixed save still counts as saved in MusicBrainz search. A partial read cannot establish absence.
- **MCP server.** Exercise [get_library](../../../mcp/src/library.ts) through the tool. Check the track count, listener URI, returned identifiers and completeness or issues. A credit or release association creates no extra save.
- **Side A.** Exercise [library loading](006-player-artist.md#earlier-apps) and [track selection](006-player-artist.md#earlier-apps). A alone stays selectable without a MusicBrainz request. A mixed save uses only its MusicBrainz ID for existing video discovery. Stub that lookup and check that preferences still belong to the listener save URI.

Keep the experiment read-only. The manager uses [readSave](../../../apps/player/library/library.ts) during [creation](../../../apps/player/library/publishSave.ts) and [edits](../../../apps/player/library/editTrack.ts) too. Verify that the trial cannot enable writes of experimental references or silently strip them. Keep existing saves and ordinary operations working. Use no live requests, sign-in or public writes. Leave the [library definitions](../../lexicons.md#record-types), Lexicons and published examples unchanged. Defer migration, matching by listener confirmation, artist lookups and new playback integrations.

## Verification and handoff

1. Reproduce the original skip with the same input before changing readers. Run `npm run check`, `npm --prefix mcp run check` and `npm --prefix player run check` independently. Include regression tests for the cases above and check that unexpected requests fail the offline tests.
2. Give Jed a short, repeatable offline walkthrough or comparison command. Show the manager and Side A rendering the save and the MCP result. Record a before-and-after table by client, including which records survived invalid inputs. Distinguish simulated responses from anything the clients established themselves.
3. Have a separate reviewer run the comparison and inspect the diff from the starting commit, especially validation, membership and writes. Append findings, fixes, checks actually run and remaining uncertainty here. Update the [handoff](../implementation-plan.md) with a recommendation for Jed on the shared format. Commit locally and leave merging to Jed.

## Try it offline

For today’s Player and MCP comparison, follow the [development checks](../../development.md#development-checks). The results below are from the original three-reader trial.

```sh
npm run compare:004c
```

Look for **A alone** in each client's output. Compare these two addresses, then compare **A first** with **A last**.

| Whose record? | Address |
| --- | --- |
| Listener's save | `at://did:plc:jjo5byrotxycqwottwh2tlfd/uk.co.jedthompson.music.library.track/3jzfcijpj2z2e` |
| The Tide Tables' studio recording A | `at://did:web:tidetables.example/example.music.recording/A` |

The [manager](../../../apps/player/reader/interoperability.test.tsx) opens the save and prints its **Recording AT URI** label and record. With A alone, the MusicBrainz result has no matching ID. Add `musicbrainz.org:11111111-2222-4333-8444-555555555555` and the result says **✓ In library** in either order.

The [MCP client](../../../mcp/test/interoperability.mjs) calls `get_library` over the SDK's in-memory transport. For A alone the result has one track, no artists or releases, `complete: true` and no issues. The tool preserves the listener URI and the original identifier order in both text and structured output.

[Side A](006-player-artist.md#earlier-apps) opens the library and selects *North Pier*. It shows **The Tide Tables · Low Water** and both addresses. A alone triggers no discovery. Either mixed order sends just the UUID to the stub once. The stub returns no links. A pasted video preference follows the listener's address when the ID list changes and stays off the remaster.

## What survived

We ran the original readers before editing them and replayed the [same inputs](../../../interop/fixtures.ts) after the changes. The reviewer also replayed the 30 cases against the starting commit. Each cell shows **before → after**. A skipped record makes the manager warn by address, MCP report `complete: false` with a count per affected collection, and Side A show the skip count for that collection.

| Simulated input | Manager | MCP | Side A |
| --- | --- | --- | --- |
| Original title and credit | Unmatched → unmatched | 1 track → 1, no IDs | 1 track → 1, no IDs |
| Recording A alone | Skipped → A indexed | Skipped → 1 complete | Skipped → selectable |
| Exact MusicBrainz ID and `catalogue.example:Studio:AbC:42` | Both IDs → both | Both → both | Both → both |
| A and exact MusicBrainz ID in either order, also tested with the unfamiliar ID | Skipped → saved | Skipped → 1 with all IDs | Skipped → 1 with all IDs |
| The Breakers' `did:plc` recording `Mix-42` | Skipped → indexed | Skipped → 1 | Skipped → 1 |
| A and B on separate saves, with or without a shared MusicBrainz ID | Both skipped → both indexed | 0 → 2 | 0 → 2 |
| Wrong or malformed URI alone or beside the exact MusicBrainz ID, plus *First Ferry* | Only *First Ferry* → same | Only *First Ferry* → same | Only *First Ferry* → same |
| URI on an artist, release, track credit and track's nested release, plus *First Ferry* | 4 skipped → 4 skipped | Only *First Ferry* → same, 3 issues | Only *First Ferry* → same, 4 skipped |
| Additional review case with A beside `catalogue.123:x`, plus *First Ferry* | Only *First Ferry* → both, no warning | Only *First Ferry* → same, incomplete | Only *First Ferry* → same, 1 skipped |

**Which master?** A finds only the listener key ending in `2e`. The anniversary recording B finds only `2f`. In a separate ambiguity test we gave both a deliberately broad MusicBrainz ID ending in `aaaaaaaaaaaa`. All three retained both addresses. A lookup by that ID in the manager returned both. Keep such IDs out of a list that claims exact identity. Title and credit alone never established A.

**What disappears?** Pair the good MusicBrainz ID with `at://did:web:host.example/example.host.audio/3jzfcijpj2z2a`. Every reader skips the whole *North Pier* save, including the good ID. The manager can't establish absence or offer an add from that partial read. The same happens with a release URI, handle, missing key, malformed DID or escape, extra path, query, fragment or reserved key. None displaces *First Ferry*.

**Where do they disagree?** For `[A, "catalogue.123:x"]` the manager indexes both identifiers. Anyone asking MCP or browsing Side A loses *North Pier*. We also tried `catalogue.123:x` alone at `3925487` and reproduced the split. The [manager](../../../shared/identifiers.ts) accepts a numeric final domain label. [MCP](../../../mcp/src/saves.ts) and [Side A](006-player-artist.md#earlier-apps) use handle validation, which requires that label to start with a letter. The extra case records this difference without changing conventional validation.

## Independent review and checks

- The reviewer inspected the diff from `3925487` through `793f324`, then checked the extra case in `e15d586`. They reran the comparison and verified byte-identical simulated responses for the disputed case. No blocker for the read-only experiment.
- The manager's original preparation check left an already built retry unchecked. Allowing repository reads of A also made removal possible. We now check the actual candidate before creation and the existing value before edits or removal. The [write tests](../../../apps/player/library/recordingWrites.test.ts) cover these paths and a stale edit missing A. A conventional duplicate still finds the existing mixed save. The reviewer's separate probe used 16 simulated GETs and observed zero writes, including with stale edit and removal inputs.
- The comparison runs 36 manager tests, one MCP test covering all 31 inputs and 37 player tests. Unexpected fetches fail the checks even when a reader catches a request error. Each client builds its own bindings and implements its own reader. They share the simulated repository and test expectations.
- `npm run check` passed 171 manager tests, `npm --prefix mcp run check` passed 14 MCP tests and `npm --prefix player run check` passed 73 player tests. All three built independently. `npm run complexity` flagged four unchanged functions in seeding, release edits and catalogue requests. No changed function was above 10.

**Limits.** The fixture supplies the account responses, record values, simulated CIDs and the claim that the synthetic UUID identifies A exactly. React tests render in jsdom. The MusicBrainz search result, video discovery and embed are simulated. Generic DID and record syntax cannot establish the publisher's identity, the existence of a recording or equivalence between IDs. No live service, sign-in, public write, playback, migration or listener confirmation was tested. The [library definitions](../../lexicons.md#record-types), Lexicons and public examples are unchanged.

## Recommendation for Jed

Keep one unordered list of **exact recording identifiers** as the candidate for a track's top-level `catalogueIds`. It lets all three updated clients retain an artist's recording address and still use a precise conventional ID. Leave distributor addresses with the artist. Keep the shared format and writers unchanged for now.

Before publication, choose the recording collection, agree the domain grammar and decide what readers should do with a bad optional ID. I would try showing the save read-only with a warning, preserving the original and using only individually valid references. That could keep *North Pier* visible without letting a partial read prove absence. The readers today drop the whole save. Older versions do that even for a valid A. If those versions must keep working, compare the [separate-field alternative from 004A](004a-artist-catalogue.md#listener-reference-check) before committing to the list.

**Jed's response.** All clients are ours and pre-release. [Backward compatibility can wait](../decisions.md#artist-catalogue-design). The next experiment should test the structure by saving from the band's catalogue and playing that save in another app, entirely locally and without MusicBrainz.
