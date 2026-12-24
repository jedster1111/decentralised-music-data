# 006 · Player and Artist

Local branch `codex/006-player-artist` starts at `5a084ff15ebca76a7a11ad9e821b11463cd88321` on unmerged 005.

Jed wants one listener app and one publisher app. Include publishing new one-track singles and finding them in Player.

- Player opens the test listener's public library, plays tracks via Apple Music or YouTube, and lets the signed-in listener manage the same saves. Keep MusicBrainz search, per-save video choices and record inspection.
- Artist shows the test publisher's public catalogue. Edit the profile, recording titles and streaming links. Publish a new recording with its single. Preserve existing credits, addresses and saved copies.
- Keep the apps on separate origins with separate permissions. Share public catalogue reads, schema bindings and session mechanics. Keep MCP independent and the fictional distributor demos separate. No changes to record formats, account access or hosting scope.

Check both builds, session boundaries, publication and retry, refresh and save, source changes, and existing library and playback behaviour. Verify the real test data and record any limits here.

## How to try it

Run `npm run dev` at the root. Open [Player](http://127.0.0.1:5174/) and [Artist](http://127.0.0.1:5180/). Each has its own sign-in. The [walkthrough](../../running-catalogue.md#publish-a-single-and-save-it) uses the publisher to create a single and the listener to save it. If Player's catalogue is already open, press **Refresh catalogue** after publishing. To hear a changed link, choose **Listen** again on the existing save.

## What changed

- [Player](../../../apps/player/App.tsx) opens a public library or the signed-in listener's library. Search, add, inspect, edit, remove and play all use the same saves. A partial read keeps valid rows visible and warns the listener. Player checks the public records again before writing.
- [Artist](../../../apps/artist/App.tsx) lists the publisher's recordings, including those without a single. It edits the profile name and each recording's title and links. Updates check the current version. Existing listener saves keep their display fields. Editing a recording leaves its release title and explicit credits intact.
- [Publication](../../../apps/artist/publish.ts) creates a recording and a one-track release in one batch. A retry reuses both addresses. Artist checks the signed-in DID and permissions and reads the public records back. [Catalogue reads](../../../shared/catalogue.ts) match each release to its recording by exact AT URI. Neither app needs a list of known singles.
- [Playback](../../../apps/player/playback/Playback.tsx) follows a saved recording to the publisher's current sources. The listener can also use MusicBrainz discovery or prefer a pasted YouTube video for that save in this browser. Keeping port 5174 preserves Side A's local preferences. Artist runs on 5180 so the old demo can keep running.
- The two builds share [public reads and browser infrastructure](../../../shared/). Each app owns its write operations. Only Player builds the hosted OAuth metadata and goes into the Pages workflow. No deployment or merge was made.

## Verification

**Live, signed out.** Artist showed The Tide Tables, *North Pier* without links and *Windowlicker* credited to Aphex Twin. Player read eight tracks, two releases and one artist from the public library. Both singles showed as saved. The *Windowlicker* save with a recording AT URI played Apple's preview to 0:04. The separate 6:06 MusicBrainz save found two YouTube matches and played to 0:02. Choosing *North Pier* cleared the previous player and showed no published source.

**Offline.** The [integration tests](../../../interop/catalogue.test.js) cover profile changes, publishing a new single, retries, discovery, saving, editing and playing the updated link. They use test accounts with simulated repository responses. Additional tests cover invalid data, stale edits, missing permissions, incomplete reads and playback choices.

- `npm run check` passed formatting, lint, TypeScript, 241 tests and both production builds. Reviewed `npm run complexity` and the generated Player metadata.
- `npm --prefix mcp run check` passed 14 tests. `npm --prefix demos/north-pier run check` passed 11 with loopback access.
- `npm run compare:004c` passed. Player and MCP agree on 39 shared cases. [The numeric domain case](004c-reader-interoperability.md#what-survived) still differs. Player accepts it and MCP skips the save.
- The seed and migration scripts built with Vite. Neither script ran.

**Limits.** Both browser sessions were signed out. No public data changed in 006. Live OAuth, publishing, editing and saving in these apps remain unverified, as do narrow screens and subscriber playback. The prototype still uses the two dedicated accounts. Album publishing, release editing and deleting published tracks are outside this pass.

## Earlier apps

The standalone Side A player, the public Soundings reader and the three-app launcher are in local commit `5a084ff`. For example, `git show 5a084ff:player/src/records.ts` shows the old reader. The current `npm run demo:005` launches Player and Artist. The fictional [North Pier demos](../../../demos/north-pier/README.md) still run separately. The [MCP server](../../../mcp/README.md) remains an independent public library reader.
