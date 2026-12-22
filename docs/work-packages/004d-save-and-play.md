# 004D · Save from an artist's catalogue and play in another app

**Ready for orchestration.** Local branch `codex/004d-save-and-play` starts at `19744aef33acf8d79028a6541047ffa835c6fe0b` on local `main` after 004C. Implementation and independent review are pending.

## The listener's demo

The Tide Tables have published *Low Water* in their own catalogue. Their music isn't on MusicBrainz. Can I browse the album in the library manager, save *North Pier*, close the manager and play my save in an independent player? A year later the band changes distributors. Can I still hear the studio recording without searching again?

Keep everything local, including publication, repository writes and audio delivery. Label the simulation clearly and make it easy to reset and repeat without editing files.

| What Jed does | What should happen |
| --- | --- |
| Start with an empty listener library. Open the band's album in the manager. | The manager reads the ordered tracklist and follows track 3 to the studio recording A. Browsing creates no saves. |
| Save *North Pier* from *Low Water*. Inspect the result. | The manager creates and reads back one track in the simulated listener repository. The same recording on the single counts as saved. A repeat save keeps the original address, date and album. The anniversary remaster B stays distinct. |
| Close the manager. Open the player afresh and select the track. | The player reads the listener's library, shows the same save address and recording URI, follows A to its current sources and plays the studio clip from Harbour Audio. |
| Switch the band to Beacon Audio, retire Harbour's copy, refresh and play again. | A fresh catalogue read finds Beacon. The same studio audio plays. Only the band's source listing and distributor availability change. The save and release tracklists stay identical. |
| Make the band's catalogue unreachable. Reopen the player, then restore the catalogue and retry. | The saved title, credit and album remain visible. Availability is unknown until a successful retry finds Beacon again. Distinguish an outage from the band withdrawing every source. Neither case removes the save or substitutes B. |

## What the experiment should establish

- **What travels with the listener?** Start with the [004C trial](004c-reader-interoperability.md#try-it-offline). Take the title, ordered credits and release title from the selected recording and album. Give the track a fresh [listener record key](../library.md#what-stays-stable) and `savedAt`. Try `at://did:web:tidetables.example/example.music.recording/A` as the sole entry in its top-level `catalogueIds`. Keep provider IDs, sources and playback URLs out of the save. Create no separate artist or release save.
- **Can the player work independently?** The simulated repository must retain the actual write across closing the manager and reloading the player. Start the player with no manager state or preselected track. Let it discover the recording from the stored save and the provider from the [artist's recording](../artist-catalogue.md#where-can-i-hear-north-pier). Keep client implementations independent. A single local server can simulate the repositories and distributors.
- **Are the records sufficient?** Let Jed inspect the listener save, the recording it points to and the source used for playback. Report which fields each app needed, what it could display during the outage and any assumptions it had to make. [Earlier client compatibility can wait](../decisions.md#artist-catalogue-design). Bring concrete problems and proposed changes to Jed before revising the shared draft, Lexicons or examples.

## Starting points and limits

- In the [manager](../../src/App.tsx), isolate the local journey from sign-in and public operations. The [index](../../src/library/membership.ts) stores full IDs, while `membershipFor` assumes MusicBrainz. Match A by exact URI. Preserve the [public write protections](../../src/library/recordingWrites.test.ts). The usual manager dev mode still uses live repository requests.
- [Soundings](../../north-pier/README.md) already has local audio, the band's [releases and sources](../../north-pier/fixtures.js) and a [player](../../north-pier/public/player.js). Reuse what helps. Its [server](../../north-pier/server.js) currently returns a fixed save from `/api/save`. That fixture cannot stand in for the listener's action in 004D.
- A prepublished local album is enough. Leave artist publishing tools, global discovery, matching the [title-only example](../../examples/library/track/3jzfcijpj2z2c.json), other catalogue integrations, payments and migration for later. No MusicBrainz dependency, external requests, real accounts or public writes in this journey.

## Verification and handoff

1. Test the empty library, write and readback, duplicate prevention, exact A versus B membership, source switch, catalogue outage and recovery. Check that a failed write cannot look saved. Fail tests on unexpected external requests. Run `npm run check`, `npm --prefix north-pier run check` and checks for any other affected client.
2. Try the journey in a browser with a fresh player session and the manager closed. Compare the actual saved record and tracklists before and after the switch. Verify the retired endpoint, fresh media requests and advancing playback time at both distributors. [004B caught buffered audio masking a failure](004b-distributor-change.md#checks-and-fixes).
3. Brief an implementation agent and a separate reviewer. Have the reviewer inspect the diff from the starting commit and repeat the demo. Coordinate fixes and verify them. Append startup and reset instructions, evidence, review findings, limitations and a record-format recommendation here. Refresh the [handoff](../implementation-plan.md), commit locally and leave merging 004D to Jed.

## Try it locally

Use Node 26 and npm 12 in the repository root. If this is a fresh checkout, run `npm ci` there first. The demo uses the manager's dependencies and generates its own audio. Start both apps with one command.

```sh
npm run demo:004d
```

Keep that terminal running. One loopback server holds the listener's repository, the band's catalogue and two fictional distributors. **Reset demo** in the [local manager](http://127.0.0.1:5176/) clears the saves, restores the catalogue and returns the band to Harbour. Reload any other tabs after resetting. Stopping the server also clears everything. The usual `npm run dev` still starts the manager that uses public repositories.

1. Open the [local manager](http://127.0.0.1:5176/). *Low Water* opens with an empty library. Choose **+ Save** beside *North Pier* at track 3. Open *North Pier* under **My library** to inspect the listener's address, date and record.
2. In the release selector choose *North Pier*. The single's only track says **In library**. Choose *Low Water (Anniversary Edition)*. Its third track is the remaster and still offers **+ Save**.
3. Close the manager tab. Open [Soundings](http://127.0.0.1:5176/player) in a fresh window. Select *North Pier*, open **View records** and compare the save with the band's recording. Play the 20-second studio clip at Harbour Audio.
4. Under **Band simulation**, choose **New distributor**. Click **Refresh catalogue**, open **View records** again and play. The band now lists Beacon Audio. The listener's record is identical.
5. Check **Catalogue unreachable**. Close the player and open [Soundings](http://127.0.0.1:5176/player) afresh. Select *North Pier*. It still shows The Tide Tables and *Low Water*. Availability is unknown. Uncheck the box, refresh and play from Beacon again.
6. Choose **Original withdrawn** and refresh. The band now lists no source. The save stays in the library. To hear B, save the remaster separately in the manager and choose it in the player.

Only A and B have clips. To test a credit without audio, save *The Crossing*. Soundings can display **The Tide Tables feat. Kai** from that save alone.

### Where the data comes from

- The [demo command](../../scripts/saveAndPlay.js) builds a [local manager](../../src/local/LocalManager.tsx) in memory. Its [repository code](../../src/local/repository.ts) follows the release's ordered references, copies the selected recording's title and ordered credits, adds the chosen release title and checks the manager's index for the complete URI. It reads the posted address and value back before showing a new save.
- The [simulation](../../north-pier/journey.js) starts with no saves. It stores the posted records in memory across browser sessions and rejects duplicate addresses or recordings. The fixed save from 004B is unavailable here. A catalogue outage blocks the band's recording and release reads while the listener and distributors stay available.
- [Soundings](../../north-pier/public/library.js) reads the library directly. Selecting a save triggers a lookup of its recording URI. The [player's provider adapters](../../north-pier/public/catalogue.js) map the artist's listing to a local media path. **View records** shows that path. A [new play](../../north-pier/public/playback.js) adds a unique query to request fresh audio.
