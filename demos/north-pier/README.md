# Soundings · North Pier

What happens to a saved song when the band changes distributors? In these two local demos, the same save can find the original recording at its new home. When the band withdraws it, the listener can still see the save and choose a remaster separately.

The band, listener and distributors are fictional. Everything runs on your machine. For the current public library, [try Player](../../README.md#try-it-without-signing-in).

## Change distributors with a track already saved

From `demos/north-pier/` with Node 26 and npm 12, run the following commands. This demo needs no package installation or account.

```sh
npm run check
npm start
```

1. Open [Soundings](http://127.0.0.1:5175/) and play *North Pier*.
2. Under **Band simulation**, choose **New distributor**, then **Refresh catalogue**. Play the track again. **View records** shows the same save and the band’s updated sources.
3. Choose **Original withdrawn** and refresh. Try the remaster at track 3 on the anniversary edition.

Choose **Original distributor** and refresh to reset. All tabs share the scenario. Set `PORT` on a second process to run an independent simulation.

## Save a track in one app and play it in another

From the **repository root** with the [root dependencies installed](../../README.md#run-player-and-artist), run `npm run demo:004d`.

1. In the [local manager](http://127.0.0.1:5176/), save *North Pier* from *Low Water*.
2. Open the [library player](http://127.0.0.1:5176/player) and select the save to look up the recording. Try the same distributor change.
3. Choose **Reset demo** in the manager or stop the server to clear your [local saves](journey.js).

The [distributor experiment](../../docs/working/work-packages/004b-distributor-change.md) and [two-app experiment](../../docs/working/work-packages/004d-save-and-play.md) record the results.

## What runs locally

- [Fixtures](fixtures.js) reproduce the [004A running orders](../../docs/working/artist-catalogue.md#each-edition-has-its-own-running-order). Changing the simulation affects the original recording’s listing or its availability. The [server](server.js) retires old media paths and logs each media request and status.
- The [reader](public/catalogue.js) follows the listener's confirmed recording URI and the three releases' ordered references. It understands this band's example collection and two mock providers. The [player](public/player.js) only requests audio after a click. The [library player](public/library.js) reads the manager’s saves.
- The [audio generator](render-audio.js) creates two original 20-second clips. The studio clip is identical at both distributors. The remaster emphasises the higher notes and stereo echoes. The recording metadata describes the fictional full track.

## Checks and build

Run `npm test` for the offline tests. They start temporary loopback servers and read the [existing unmatched example](../../examples/library/track/3jzfcijpj2z2c.json) directly. `npm run build` renders the clips and copies a standalone server and player into `dist/`. `npm run check` builds and runs the tests. `npm run dev` renders the clips and serves the source files directly. Restart after editing.
