# 004B · Play North Pier after the band changes distributors

**Ready for orchestration.** Local branch `codex/004b-distributor-change` starts at `ccbb489006f7b1eef9d3ee3134429877143de578` on the unmerged 004A branch. Implementation and independent review are pending.

## The listener's demo

I saved the studio recording of *North Pier* from *Low Water*. A year later The Tide Tables change distributors. Can I open an independent player, press play on the same save and hear the same recording without searching again?

Build a small local browser player. Give Jed a simple control to simulate the band's changes, separate from the listener's controls. Let him refresh the catalogue and replay the scenario without editing files. Show which recording is saved, where the audio comes from and what changed.

| Step | What Jed should be able to try |
| --- | --- |
| Original distributor | Play the saved recording A. See it marked as saved on the album at track 3 and the single at track 1. |
| New distributor | Change only A's source list, retire the old endpoint and refresh. Press play on the same save and hear A from the replacement endpoint. |
| Original withdrawn | Empty A's source list and refresh. The save stays visible. Explain that the band lists no current source for A. |
| Remaster still available | Choose B on the anniversary edition and hear the difference. Never substitute B automatically or mark it as the saved recording. |
| Catalogue unreachable | Simulate a failed read of A. Keep the saved title and credit visible, explain that availability is unknown and let the listener retry after recovery. |

## Scope and acceptance

- Use the [004A catalogue draft](../artist-catalogue.md#each-edition-has-its-own-running-order) as local test data. Reconstruct the three ordered releases from their recording references. Only A and B need audio. Use short original or cleared local samples, the same audio for A at both distributors and a distinguishable version for B. Label the simulation clearly.
- Start with a separate [confirmed save of A](../artist-catalogue.md#one-list-of-recording-identifiers) at a stable fictional listener AT URI. Keep its address and contents and all three tracklists unchanged throughout. The [existing title-only example](../../examples/library/track/3jzfcijpj2z2c.json) must stay unmatched. Test it separately.
- Read the save, follow the band's recording URI and resolve its [current sources](../artist-catalogue.md#where-can-i-hear-north-pier) independently of the manager, MCP server and Side A. The simulation changes the data the player reads. The player must discover the new source from that data. Keep provider references out of the save.
- Distinguish a provider the player doesn't support, a listed source that fails to play, an empty list and an unreadable recording. Don't offer stale audio as a current source after refresh. Keep all requests local.
- Leave the [three existing readers](004a-artist-catalogue.md#listener-reference-check), shared library draft, Lexicons and existing examples unchanged. No artist publishing UI, live repositories, authentication, public writes, real provider integrations, payments or migration. Raise any proposed shared format change with Jed using the concrete case that exposed it.

## Verification and handoff

1. Run the new player's offline tests and standalone build, then `npm run check` at the root. Cover exact recording matches, the unmatched save, source changes, unsupported and failed sources, withdrawal, failed reads and recovery. Compare the save and tracklists before and after.
2. With the other apps closed, try the demo in a browser at desktop and narrow widths. Check the actual media requests and advancing playback time for both distributors and B. Repeat the switch with the old source unavailable and check that a fresh read finds the replacement. Record what played and what was simulated.
3. Have a separate reviewer follow the demo and inspect the branch diff from the starting commit. Append findings, fixes, checks actually run, exact local startup instructions and remaining uncertainties here. Update the [handoff](../implementation-plan.md) and bring the demo back to Jed. Keep everything local and leave merging to Jed.
