# 005 · Follow a saved recording to Apple Music

> The three-app instructions below describe 005. For the current apps, see [Player and Artist](../../../README.md#run-player-and-artist).

**Complete.** Local branch `codex/005-public-records` starts at `497724b0185d28322440f4885adc8244cbbfafa0` on 004D. [Replay the public save](#try-it-locally) or [inspect the three records](#live-verification).

Can I save a song from an artist's catalogue, close the manager and hear it in another player without searching for it again?

## The demo

1. **Publish one recording and a one-track release.** The test artist puts an Apple Music song link on the recording. The release lists the recording's DID-based AT URI in `tracks`. Read both records back from the artist's public repository.
2. **Save in the manager.** Browse that release as the test listener. Save the track and read it back from the listener's public repository. A repeat save should keep the same address and date.
3. **Listen in Soundings.** Close the manager. Start a fresh player with the listener's account, select the save and follow its recording URI to the artist's current sources. Press play in Apple's embedded player. Keep **Open in Apple Music** available if the embed cannot play here.

Show the listener's save, the artist's recording and the Apple Music link together. A reviewer should be able to trace the link back to the artist without any manager state, MusicBrainz lookup, pasted URL or simulated response.

## What each record carries

| Owner | Collection | What the demo needs |
| --- | --- | --- |
| Artist | `uk.co.jedthompson.music.catalogue.recording` | Title, ordered credits and `sources`. Each source has a `url`. |
| Artist | `uk.co.jedthompson.music.catalogue.release` | Title, release credits and ordered recording AT URIs in `tracks`. |
| Listener | `uk.co.jedthompson.music.library.track` | Fresh TID, `savedAt`, title, credits, release title and the recording AT URI in top-level `catalogueIds`. Keep the streaming URL with the artist. |

This excerpt uses [*Windowlicker* by Aphex Twin](https://music.apple.com/gb/song/281953327). The player recognises the song URL and builds the embed. The artist can use the same field for another service later.

```json
{
  "sources": [
    { "url": "https://music.apple.com/gb/song/281953327" }
  ]
}
```

The Tide Tables published *Windowlicker (005 test release)* for this experiment. The recording and release credit Aphex Twin. The new save sits alongside the existing MusicBrainz save. The earlier *Windowlicker* and *North Pier* saves remain unchanged.

## Test accounts

| Role | Handle | DID |
| --- | --- | --- |
| Artist | `thetidetables.bsky.social` | [`did:plc:ghxhnq7kuk2yazw23k3tnoau`](https://plc.directory/did:plc:ghxhnq7kuk2yazw23k3tnoau) |
| Listener | `music-data-test.bsky.social` | [`did:plc:jjo5byrotxycqwottwh2tlfd`](https://plc.directory/did:plc:jjo5byrotxycqwottwh2tlfd) |

Both handles resolved back to the expected DIDs and their PDSs confirmed them. The artist had no music collections before this test. The publisher and manager use separate sessions and check the signed-in DID before writing.

## Before implementation

- **Live reads.** The [MCP demo](../../../mcp/demo.mjs) returned one artist, two releases and six tracks. The [public North Pier save](https://scalycap.us-west.host.bsky.network/xrpc/com.atproto.repo.getRecord?repo=did%3Aplc%3Ajjo5byrotxycqwottwh2tlfd&collection=uk.co.jedthompson.music.library.track&rkey=3n525uouti32z) contains only its type, title and credit. The existing *Windowlicker* save points to [MusicBrainz](https://musicbrainz.org/recording/6e2ca4ec-eda1-4ce4-8d65-1d9366ba8079), which supplied the Apple link above. Apple's standalone embed displayed the song and play control in signed-out Edge.
- **Local replay.** Feeding those six public tracks to [Soundings](../../../demos/north-pier/public/library.js) in jsdom displayed zero tracks. Both *North Pier* and *Bohemian Rhapsody* lack a release. The four tracks with releases displayed together. The player also assumes credits are present. Both fields are optional.
- **Local validation.** Replacing `example.music.recording` with `uk.co.jedthompson.music.catalogue.recording` in a test save caused the manager, MCP and Side A to reject it. The [manager's write checks](../../../apps/player/library/recordingWrites.test.ts) also deliberately block the trial URI. Root `npm run check` passed 177 tests.

## How to verify it

1. **Records.** Test the [three library readers](004c-reader-interoperability.md#try-it-offline) with the proposed recording URI before enabling [manager writes](../../../apps/player/library/publishSave.ts). Check exact URI matching, failed writes and retries. A missing credit or release must leave the library readable.
2. **Playback.** Have [Soundings](../../../demos/north-pier/public/catalogue.js) recognise a song-specific HTTPS link on `music.apple.com`. Keep unsupported links out of the embed. Verify that the embedded song ID matches the URL in the artist's record and that playback time advances. A [signed-out preview](https://artists.apple.com/support/1117-apple-music-marketing-tools) is enough for this test. Report full playback only if observed. Opening a link alone proves navigation.
3. **Failure.** When the recording is unreachable, has no sources or Apple refuses playback, keep the save visible and explain what happened. Never silently switch to a different recording.
4. **Lexicon reference.** Document the artist's recording and release and the listener's use of the recording URI in [docs/lexicons.md](../../lexicons.md). Check the field tables and JSON examples against the implemented schemas. Leave any unimplemented parts labelled as proposals.
5. **Handoff.** Run `npm run check` at the root and separately in `mcp`, `player` and `north-pier`. Keep automated tests offline. Have an independent reviewer repeat the live journey with the manager closed. Record the addresses, observed playback and any limitations here.

**Outside 005.** PDS audio storage, audio proxies, additional providers, subscription integration, distributor changes, matching old saves and [prototype migrations](../decisions.md#artist-catalogue-design).

## Try it locally

**Play the existing save.** From the root run `npm --prefix north-pier run apple`. Open [Soundings](http://127.0.0.1:5179/), select *Windowlicker* marked **Artist catalogue** and press **Play** inside Apple's player. **View records** shows the path to the song. Select the earlier *Windowlicker* to see the difference. This needs no sign-in or MusicKit setup.

**Try all three apps.** Stop the standalone player first. With root dependencies installed, run `npm run demo:005`. The [launcher](006-player-artist.md#earlier-apps) builds the manager and test publisher into memory. Restart after code changes. Each app has its own origin. Starting the servers and signing in write no music records.

1. The [publisher](http://127.0.0.1:5177/) uses `thetidetables.bsky.social`. **Publish Windowlicker** publishes the [recording](../../../examples/catalogue/recording/3n5byzkyd4k2i.json) and [release](../../../examples/catalogue/release/3n5byzkyd4l2i.json) together. The [publisher](../../../apps/artist/publish.ts) checks both keys even if the response is lost. We have already published both.
2. In the [manager](http://127.0.0.1:5178/), sign in as `music-data-test.bsky.social`. The [catalogue reader](../../../shared/catalogue.ts) follows the release's tracklist. **Add to library** used the manager's normal public save and readback. Expect **In library** for *Windowlicker* now.
3. Close both tabs and open [Soundings](http://127.0.0.1:5179/) as above.

## Artist profile follow-up

On `codex/005-public-records` from `15cab479bf4671e430b6d46e2881f2d302bbe3b3`, Jed asked about repeated credits. The publisher now has one [music profile](../../lexicons.md#where-the-credit-comes-from) with a name. The [North Pier recording](../../../examples/catalogue/recording/3n5c54naqvk2l.json) and [single](../../../examples/catalogue/release/3n5c54naqvl2l.json) omit credits. The publisher's profile supplies both. *Windowlicker* still explicitly credits Aphex Twin.

**Live result.** The [profile](https://pds-e09a0bfc.us-east.host.bsky.network/xrpc/com.atproto.repo.getRecord?repo=did%3Aplc%3Aghxhnq7kuk2yazw23k3tnoau&collection=uk.co.jedthompson.music.catalogue.profile&rkey=self) supplied *The Tide Tables* for both the [recording](https://pds-e09a0bfc.us-east.host.bsky.network/xrpc/com.atproto.repo.getRecord?repo=did%3Aplc%3Aghxhnq7kuk2yazw23k3tnoau&collection=uk.co.jedthompson.music.catalogue.recording&rkey=3n5c54naqvk2l) and the [single](https://pds-e09a0bfc.us-east.host.bsky.network/xrpc/com.atproto.repo.getRecord?repo=did%3Aplc%3Aghxhnq7kuk2yazw23k3tnoau&collection=uk.co.jedthompson.music.catalogue.release&rkey=3n5c54naqvl2l). The manager copied that name into a [new save](https://scalycap.us-west.host.bsky.network/xrpc/com.atproto.repo.getRecord?repo=did%3Aplc%3Ajjo5byrotxycqwottwh2tlfd&collection=uk.co.jedthompson.music.library.track&rkey=3n5c5m7e6gc2f). The [original unmatched save](https://scalycap.us-west.host.bsky.network/xrpc/com.atproto.repo.getRecord?repo=did%3Aplc%3Ajjo5byrotxycqwottwh2tlfd&collection=uk.co.jedthompson.music.library.track&rkey=3n525uouti32z) stayed separate. The listener now has eight tracks.

We changed only the music profile to *The Tides* and reloaded the manager. The catalogue showed the new name on the track and release. *Windowlicker* still credited Aphex Twin. Both the manager's library and a fresh Soundings page showed *The Tide Tables* on the saved track. Soundings correctly reported no current sources. We restored *The Tide Tables* and checked all four new records directly. The recording and save kept the same CIDs observed during the rename.

**Try it.** Run `npm run demo:005`. Change the public artist name in the [publisher](http://127.0.0.1:5177/) and reload the [manager](http://127.0.0.1:5178/). Compare the catalogue above the library with the saved track below. In [Soundings](http://127.0.0.1:5179/), choose *North Pier* marked **Artist catalogue** and open **View records**. Only the listener's save contains the credit. The profile currently holds just the name.

The [offline integration tests](../../../interop/catalogue.test.js) cover renaming, an unavailable profile, conflicting edits, independent release and recording credits, and opening a saved track in Soundings without the profile. All checks passed with 204 manager tests, 14 MCP tests, 83 Side A tests and 15 Soundings tests.

## Live verification

On 22 December 2026 we published the two catalogue records and saved the track. Both catalogue records matched the example files. The release's only track and the listener's only catalogue ID were the same recording address.

- [Listener save](https://scalycap.us-west.host.bsky.network/xrpc/com.atproto.repo.getRecord?repo=did%3Aplc%3Ajjo5byrotxycqwottwh2tlfd&collection=uk.co.jedthompson.music.library.track&rkey=3n5bzwqyjxs2v) · `at://did:plc:jjo5byrotxycqwottwh2tlfd/uk.co.jedthompson.music.library.track/3n5bzwqyjxs2v`
- [Recording](https://pds-e09a0bfc.us-east.host.bsky.network/xrpc/com.atproto.repo.getRecord?repo=did%3Aplc%3Aghxhnq7kuk2yazw23k3tnoau&collection=uk.co.jedthompson.music.catalogue.recording&rkey=3n5byzkyd4k2i) · `at://did:plc:ghxhnq7kuk2yazw23k3tnoau/uk.co.jedthompson.music.catalogue.recording/3n5byzkyd4k2i`
- [One-track release](https://pds-e09a0bfc.us-east.host.bsky.network/xrpc/com.atproto.repo.getRecord?repo=did%3Aplc%3Aghxhnq7kuk2yazw23k3tnoau&collection=uk.co.jedthompson.music.catalogue.release&rkey=3n5byzkyd4l2i) · `at://did:plc:ghxhnq7kuk2yazw23k3tnoau/uk.co.jedthompson.music.catalogue.release/3n5byzkyd4l2i`

**Manager.** Reloading kept the same address, CID and save time (`2026-12-22T21:51:19.171Z`). A second run of the manager's save logic against the public data returned the existing save. A counter in place of the create call recorded zero attempts. MCP and Side A each read one artist, two releases and seven tracks without skipping any. Only the [earlier save](https://scalycap.us-west.host.bsky.network/xrpc/com.atproto.repo.getRecord?repo=did%3Aplc%3Ajjo5byrotxycqwottwh2tlfd&collection=uk.co.jedthompson.music.library.track&rkey=3n56q2gqsc22n) of *Windowlicker* had a MusicBrainz ID.

**Playback.** With both writing tabs closed, a fresh Soundings page loaded all seven tracks. The earlier *Windowlicker* showed no test publisher link. The new save led to the publisher's [song link](https://music.apple.com/gb/song/281953327) and [Apple embed](https://embed.music.apple.com/gb/song/281953327) with the same ID. Signed out, we pressed play and saw the timer advance from 0:00 to 0:05 of 1:30, then paused. Refreshing the library found the same source again.

**Limits.** An independent reviewer repeated the live reads from Soundings, distinguished both saves and confirmed the recording, tracklist and Apple song ID. The reviewer had no browser for a second playback check. We didn't test subscriber playback or a live refusal from Apple. Apple's frame handles its own playback messages. Soundings keeps **Open in Apple Music** available.

## Independent review and checks

- **Before publishing.** Both handles and DIDs matched on a fresh check. The publisher's two catalogue collections were empty. The [new Soundings reader](006-player-artist.md#earlier-apps) and independent reviewer each recovered six tracks from the real library. Selecting *North Pier* without an album worked. Selecting the older *Windowlicker* showed no test publisher link.
- **Apple.** A separate signed-out embed also showed 1:30, longer than the [30 seconds in Apple's guide](https://artists.apple.com/support/1117-apple-music-marketing-tools). Soundings assumes no fixed preview length.
- **Offline tests.** The three existing readers accepted the new reference before manager writes were enabled. [Integration tests](../../../interop/catalogue.test.js) exercised the publication batch, one-click save, reopening the manager, an independent player, an unreachable recording, withdrawal and a replacement source with mocked repository responses. Root `npm run check` passed 199 tests. The separate checks passed 14 in MCP, 83 in Side A and 15 in Soundings. The Soundings tests need loopback for the older local demos.
- **Independent findings.** The reviewer validated the four JSON examples in the Lexicon reference and the six example files. After two clicks on the same track, a late response to the first click could restore a withdrawn source. Each selection now has its own request identity. An encoded path segment could also send the direct link to a different path from the embed. The supported song slug now excludes percent escapes. Both fixes passed regression tests and independent retests. The publisher also explains missing creation permissions.
