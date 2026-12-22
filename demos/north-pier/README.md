# Soundings · North Pier

## Public library and Apple Music

Run `npm run apple` from this directory with Node 26 and open [Soundings](http://127.0.0.1:5179/). No installation or sign-in is needed. The [reader](public/publicRecords.js) loads the test listener's public tracks directly from their PDS. Select a track marked **Artist catalogue** to check the test publisher's recording and load Apple's player if a supported song link is present. Open **View records** to trace the two addresses and the link. The [005 walkthrough](../../docs/work-packages/005-public-records.md#try-it-locally) covers publication and saving.

## Local simulations

A local player for [004B](../../docs/work-packages/004b-distributor-change.md). The band, listener and distributors are fictional. The browser makes same-origin requests to a single loopback server. No installation or account is needed.

For [004D](../../docs/work-packages/004d-save-and-play.md), run `npm run demo:004d` from the **repository root** with the root dependencies installed. Start in the [manager](http://127.0.0.1:5176/), save a track and open the [library player](http://127.0.0.1:5176/player). The [local repository](journey.js) retains your saves until you reset in the manager or stop the server. The [library player](public/library.js) reads those saves and looks up a recording only when selected. The instructions below run 004B with its fixed save.

From this directory with Node 26 and npm 12, run the following commands.

```sh
npm run check
npm start
```

Open [the player](http://127.0.0.1:5175/) and play the saved track. Choose **New distributor** under **Band simulation**, press **Refresh catalogue** and play again. **View records** shows the same save and the band's updated sources. Choose **Original withdrawn** and refresh. You can still play the remaster at track 3 on the anniversary edition.

The server shares one scenario across its tabs. Choose **Original distributor** and refresh to reset. To try a second simulation independently, set the `PORT` environment variable for a second process.

## What runs locally

- [Fixtures](fixtures.js) reproduce the [004A running orders](../../docs/artist-catalogue.md#each-edition-has-its-own-running-order). Changing the simulation affects A's listing or its availability. The [server](server.js) retires old media paths and logs each media request and status.
- The [reader](public/catalogue.js) follows the listener's confirmed recording URI and the three releases' ordered references. It understands this band's example collection and two mock providers. The [player](public/player.js) only requests audio after a click.
- The [audio generator](render-audio.js) creates two original 20-second clips. The studio clip is identical at both distributors. The remaster emphasises the higher notes and stereo echoes. The recording metadata describes the fictional full track.

## Checks and build

Run `npm test` for the offline tests. They start temporary loopback servers and read the [existing unmatched example](../../examples/library/track/3jzfcijpj2z2c.json) directly. `npm run build` renders the clips and copies a standalone server and player into `dist/`. `npm run check` builds and runs the tests. `npm run dev` renders the clips and serves the source files directly. Restart after editing.
