# 004C · Read the same North Pier save in three clients

**Ready for orchestration.** Local branch `codex/004c-reader-interoperability` starts at `3925487ea64d920fd17c4004129179ef2db355d9` on the unmerged 004B branch. Implementation and independent review are pending.

## The listener's demo

I saved the studio recording of *North Pier* from *Low Water*. Can I see it in the library manager, ask the Music Library MCP server what I saved and select it in Side A, even if the band's catalogue is offline? Show me the same listener save address and the band's recording A in all three. Add an exact MusicBrainz recording ID and swap the order of the two identifiers. What changes for me?

[004B](004b-distributor-change.md#browser-checks) showed why the band's address is useful when a distributor changes. [004A](004a-artist-catalogue.md#listener-reference-check) found that all three existing readers drop the entire save when that address appears in `catalogueIds`. Test the [proposed one-list design](../artist-catalogue.md#one-list-of-recording-identifiers) offline before deciding whether to change the shared format.

## Give all three readers the same records

Use one set of simulated repository responses through the clients' own read paths. Start with the confirmed track value in [004B's fixtures](../../north-pier/fixtures.js). Use the existing test account's DID in the simulated listener envelope so the account checks stay intact. Keep the same save URI across variants. Share test data and expected results, keeping each reader independently implemented and buildable.

| Case | What to verify |
| --- | --- |
| [Original title and credit](../../examples/library/track/3jzfcijpj2z2c.json) only | The save stays visible and unmatched. Identical text cannot establish A. |
| A alone | All three retain the save and the exact recording URI without contacting the band. The anniversary remaster B remains distinct. |
| Conventional IDs alone, then mixed with A in either order | Use a synthetic MusicBrainz ID that identifies A exactly. Preserve unfamiliar domain IDs, including case and extra colons in their suffixes. Order changes neither membership nor discovery. |
| A and B on separate saves | Each exact URI finds only its own save. Keep both listener addresses. A MusicBrainz ID [shared across masters](../artist-catalogue.md#matching-across-catalogues) cannot tell them apart. Demonstrate that ambiguity separately. |
| Wrong or malformed references, alone and beside a valid ID | Try a distributor's audio URI, an unrelated record, a handle instead of a DID and a missing key. None establishes a recording match. Compare retained saves, skipped records and warnings. Keep neighbouring valid saves readable. |
| An artist, release, credit or nested release containing a recording URI | Existing validation still applies. Only a track's top-level `catalogueIds` participates in this experiment. |

For this trial, use DID-based record addresses in the illustrative `example.music.recording` collection. Include another fictional artist to catch hard-coded band names or keys. This collection name is provisional. A syntactically valid address alone cannot verify who made the music. Bring any disagreement over keeping or skipping a mixed invalid save to Jed with the actual example and its consequences.

## What each client must demonstrate

- **Manager.** Exercise [repository reads](../../src/reader/repository.ts), [display](../../src/library/LibraryView.tsx) and the [membership index](../../src/library/membership.ts). Inspect the recording reference without treating `at` as a catalogue domain. A valid mixed save still counts as saved in MusicBrainz search. A partial read cannot establish absence.
- **MCP server.** Exercise [get_library](../../mcp/src/library.ts) through the tool. Check the track count, listener URI, returned identifiers and completeness or issues. A credit or release association creates no extra save.
- **Side A.** Exercise [library loading](../../player/src/library.ts) and [track selection](../../player/src/Player.tsx). A alone stays selectable without a MusicBrainz request. A mixed save uses only its MusicBrainz ID for existing video discovery. Stub that lookup and check that preferences still belong to the listener save URI.

Keep the experiment read-only. The manager uses [readSave](../../src/library/library.ts) during [creation](../../src/library/publishSave.ts) and [edits](../../src/library/editTrack.ts) too. Verify that the trial cannot enable writes of experimental references or silently strip them. Keep existing saves and ordinary operations working. Use no live requests, sign-in or public writes. Leave the [library draft](../library.md), Lexicons and published examples unchanged. Defer migration, matching by listener confirmation, artist lookups and new playback integrations.

## Verification and handoff

1. Reproduce the original skip with the same input before changing readers. Run `npm run check`, `npm --prefix mcp run check` and `npm --prefix player run check` independently. Include regression tests for the cases above and check that unexpected requests fail the offline tests.
2. Give Jed a short, repeatable offline walkthrough or comparison command. Show the manager and Side A rendering the save and the MCP result. Record a before-and-after table by client, including which records survived invalid inputs. Distinguish simulated responses from anything the clients established themselves.
3. Have a separate reviewer run the comparison and inspect the diff from the starting commit, especially validation, membership and writes. Append findings, fixes, checks actually run and remaining uncertainty here. Update the [handoff](../implementation-plan.md) with a recommendation for Jed on the shared format. Commit locally and leave merging to Jed.
