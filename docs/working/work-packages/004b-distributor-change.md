# 004B · Play North Pier after the band changes distributors

**Complete and independently reviewed.** Local branch `codex/004b-distributor-change` starts at `ccbb489006f7b1eef9d3ee3134429877143de578` on the 004A branch. [Try the demo](#try-it-locally).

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
- Start with a separate [confirmed save of A](../artist-catalogue.md#one-list-of-recording-identifiers) at a stable fictional listener AT URI. Keep its address and contents and all three tracklists unchanged throughout. The [existing title-only example](../../../examples/library/track/3jzfcijpj2z2c.json) must stay unmatched. Test it separately.
- Read the save, follow the band's recording URI and resolve its [current sources](../artist-catalogue.md#where-can-i-hear-north-pier) independently of the manager, MCP server and Side A. The simulation changes the data the player reads. The player must discover the new source from that data. Keep provider references out of the save.
- Distinguish a provider the player doesn't support, a listed source that fails to play, an empty list and an unreadable recording. Don't offer stale audio as a current source after refresh. Keep all requests local.
- Leave the [three existing readers](004a-artist-catalogue.md#listener-reference-check), shared library draft, Lexicons and existing examples unchanged. No artist publishing UI, live repositories, authentication, public writes, real provider integrations, payments or migration. Raise any proposed shared format change with Jed using the concrete case that exposed it.

## Verification and handoff

1. Run the new player's offline tests and standalone build, then `npm run check` at the root. Cover exact recording matches, the unmatched save, source changes, unsupported and failed sources, withdrawal, failed reads and recovery. Compare the save and tracklists before and after.
2. With the other apps closed, try the demo in a browser at desktop and narrow widths. Check the actual media requests and advancing playback time for both distributors and B. Repeat the switch with the old source unavailable and check that a fresh read finds the replacement. Record what played and what was simulated.
3. Have a separate reviewer follow the demo and inspect the branch diff from the starting commit. Append findings, fixes, checks actually run, exact local startup instructions and remaining uncertainties here. Update the [handoff](../implementation-plan.md) and bring the demo back to Jed. Keep everything local and leave merging to Jed.

## Try it locally

From the repository root with Node 26 and npm 12, run the following commands. No package install is needed.

```sh
npm --prefix demos/north-pier run check
npm --prefix demos/north-pier start
```

Open [North Pier](http://127.0.0.1:5175/). The server starts with Harbour Audio. All tabs on that server share the same simulated band. For a fresh run from source, stop the server with Ctrl+C and use `npm --prefix demos/north-pier run dev`.

The [audio generator](../../../demos/north-pier/render-audio.js) renders an original 20-second instrumental twice. Both distributors serve the same studio WAV. The remaster brings the bell melody forward, adds stereo echoes and brightens the percussion.

1. Play **North Pier**. Look for **Saved** on *Low Water* track 3 and the single's track 1. Open **View records** to compare the listener's save with the band's recording A.
2. Under **Band simulation**, select **New distributor**. Press **Refresh catalogue**, then play the saved track. The source changes from Harbour Audio to Beacon Audio. In **View records** only A's `sources` have changed.
3. Select **Original withdrawn** and refresh. The save remains, with no current source. Scroll to track 3 of *Low Water (Anniversary Edition)* and press its play button to hear B. It remains unsaved.
4. Try **Catalogue unreachable** and refresh. Availability is unknown. Return to **New distributor**, refresh and play to recover. **Unsupported provider** explains why the player can't use a listing. **Playback failure** lists Beacon but fails when you press play.
5. Choose **Original distributor** and refresh to start again. To see the old endpoint fail, open the original in a second tab before switching in the first. In the second tab press play for the first time, then refresh the catalogue and try again.

## Browser checks

On 22 December 2026 we used the in-app browser at 1366 × 850 and 375 × 812 with the manager, MCP server and Side A off. The table shows elapsed playback in seconds. Each media path returned HTTP 206 for the browser's range request.

| Choice | Local request path | Desktop | Narrow |
| --- | --- | ---: | ---: |
| A at Harbour | `/media/harbour/42.wav` | 0.06 → 3.18 | 0.02 → 3.49 |
| A at Beacon | `/media/beacon/209.wav` | 0.19 → 3.51 | 0.18 → 3.82 |
| B after A was withdrawn | `/media/beacon/381.wav` | 0.01 → 2.94 | 0.06 → 3.55 |

On the narrow screen a full page reload found Beacon after the switch. In a separate two-tab test, the second tab tried Harbour's retired file and received HTTP 410. **Refresh catalogue** found Beacon, where the same save played past three seconds. Withdrawal stopped playback and left A saved in both positions. B played only on request. A failed recording read kept the title and credit visible, and a fresh read after recovery restored A.

### Checks and fixes

- The draft and fixtures agreed on all 23 positions, 13 recordings, Kai's guest credit and the confirmed recording reference. The original title-and-credit example matched no positions. Malformed IDs and provider track numbers could pass through JavaScript string conversion. The reader now checks their types, skips unusable entries and checks returned recording addresses. The remaster control belongs specifically to B.
- After a successful play, the browser reused over five seconds of buffered Beacon audio during **Playback failure**, with no request in the server log. Each [new play now makes a fresh request](../decisions.md#artist-catalogue-design). Repeating the sequence produced HTTP 503 twice, including the retry. Restoring Beacon produced 206 and advancing playback. Pause and resume kept the same request and position.
- `npm --prefix demos/north-pier run check` built the player and passed nine offline tests. In a clean temporary directory the demo source alone built and served the page, local assets and clips. Full and partial responses matched the generated files, both studio files were byte-identical and B differed. Across the six scenarios and a repeated switch the save and releases were unchanged.
- Root `npm run check` passed 131 tests and the production build. Separate Prettier and ESLint checks on the demo passed, including a complexity review at 10.

### Independent review

The reviewer inspected the diff from `ccbb489` through `6b69019` and the walkthrough, ran the eight tests then present and tried all six scenarios on a separate local server. Playback advanced for both distributors and the explicitly chosen remaster. The reviewer verified the same save before and after, reproduced the two-tab switch and found no blockers.

The reviewer pointed out that retrying a retired URL would keep failing. The error now also suggests refreshing the catalogue. We followed that prompt after a 410 and reached Beacon again. A ninth test exercises the player's own URL generator when the same listing first works and then fails. The browser check covers actual media buffering.

### Limits

One loopback server simulates the listener, band and both distributors. The player understands the band's illustrative recording addresses and two provider formats. We checked browser playback clocks, request logs and audio bytes. We didn't verify speaker output or live distribution. The same address alone can't prove a real provider served the intended master. The existing readers still [skip saves containing bare recording AT URIs](004a-artist-catalogue.md#listener-reference-check). No public data, shared format, examples or existing client code changed.
