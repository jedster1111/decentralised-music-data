# 005 · Follow a saved recording to Apple Music

**In progress.** Local branch `codex/005-public-records` starts at `497724b0185d28322440f4885adc8244cbbfafa0` on 004D. Jed approved publishing the *Windowlicker* recording, test release and listener save described below.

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

Credit Aphex Twin and label the release *Windowlicker (005 test release)*. The Tide Tables are only the test publisher. The new save would sit alongside the existing MusicBrainz save. Keep them distinct by address and leave the existing *Windowlicker* and *North Pier* tracks untouched.

## Test accounts

| Role | Handle | DID |
| --- | --- | --- |
| Artist | `thetidetables.bsky.social` | [`did:plc:ghxhnq7kuk2yazw23k3tnoau`](https://plc.directory/did:plc:ghxhnq7kuk2yazw23k3tnoau) |
| Listener | `music-data-test.bsky.social` | [`did:plc:jjo5byrotxycqwottwh2tlfd`](https://plc.directory/did:plc:jjo5byrotxycqwottwh2tlfd) |

Both handles resolved back to the expected DIDs and their PDSs confirmed them. The artist had no collections under `uk.co.jedthompson.music`. Check the signed-in DID for each write. Keep artist and listener sessions separate.

## Before implementation

- **Live reads.** The [MCP demo](../../mcp/demo.mjs) returned one artist, two releases and six tracks. The [public North Pier save](https://scalycap.us-west.host.bsky.network/xrpc/com.atproto.repo.getRecord?repo=did%3Aplc%3Ajjo5byrotxycqwottwh2tlfd&collection=uk.co.jedthompson.music.library.track&rkey=3n525uouti32z) contains only its type, title and credit. The existing *Windowlicker* save points to [MusicBrainz](https://musicbrainz.org/recording/6e2ca4ec-eda1-4ce4-8d65-1d9366ba8079), which supplied the Apple link above. Apple's standalone embed displayed the song and play control in signed-out Edge. Playback remains unverified.
- **Local replay.** Feeding those six public tracks to [Soundings](../../north-pier/public/library.js) in jsdom displayed zero tracks. Both *North Pier* and *Bohemian Rhapsody* lack a release. The four tracks with releases displayed together. The player also assumes credits are present. Both fields are optional.
- **Local validation.** Replacing `example.music.recording` with `uk.co.jedthompson.music.catalogue.recording` in a test save caused the manager, MCP and Side A to reject it. The [manager's write checks](../../src/library/recordingWrites.test.ts) also deliberately block the trial URI. Root `npm run check` passed 177 tests.

## How to verify it

1. **Records.** Test the [three library readers](004c-reader-interoperability.md#try-it-offline) with the proposed recording URI before enabling [manager writes](../../src/library/publishSave.ts). Check exact URI matching, failed writes and retries. A missing credit or release must leave the library readable.
2. **Playback.** Have [Soundings](../../north-pier/public/catalogue.js) recognise a song-specific HTTPS link on `music.apple.com`. Keep unsupported links out of the embed. Verify that the embedded song ID matches the URL in the artist's record and that playback time advances. A [signed-out preview](https://artists.apple.com/support/1117-apple-music-marketing-tools) is enough for this test. Report full playback only if observed. Opening a link alone proves navigation.
3. **Failure.** When the recording is unreachable, has no sources or Apple refuses playback, keep the save visible and explain what happened. Never silently switch to a different recording.
4. **Lexicon reference.** Document the artist's recording and release and the listener's use of the recording URI in [docs/lexicons.md](../lexicons.md). Check the field tables and JSON examples against the implemented schemas. Leave any unimplemented parts labelled as proposals.
5. **Handoff.** Run `npm run check` at the root and separately in `mcp`, `player` and `north-pier`. Keep automated tests offline. Have an independent reviewer repeat the live journey with the manager closed. Record the addresses, observed playback and any limitations here.

**Outside 005.** PDS audio storage, audio proxies, additional providers, subscription integration, distributor changes, matching old saves and [prototype migrations](../decisions.md#artist-catalogue-design).

## Try it locally

Run `npm run demo:005` at the repository root. The [launcher](../../scripts/apple.js) builds the manager and test publisher into memory. Restart after code changes. The three pages have separate origins. Starting the servers and signing in write no music records.

1. In the [publisher](http://127.0.0.1:5177/), sign in as `thetidetables.bsky.social`. **Publish recording and release** creates the [recording](../../examples/catalogue/recording/3n5byzkyd4k2i.json) and [release](../../examples/catalogue/release/3n5byzkyd4l2i.json) together. The [publisher](../../src/catalogue/publish.ts) reads both back at the same keys even if the response is lost.
2. In the [manager](http://127.0.0.1:5178/), sign in as `music-data-test.bsky.social`. The [catalogue reader](../../src/catalogue/artist.ts) reads the release and follows its tracklist. **Add to library** uses the manager's normal public save, duplicate check, readback and retry. Reload to see **In library**. Close both tabs.
3. Open [Soundings](http://127.0.0.1:5179/) and select *Windowlicker* marked **Artist catalogue**. Press **Play** in Apple's player. Inspect **View records** and compare with the earlier *Windowlicker* save, which has only a MusicBrainz reference. Once the records exist you can stop the combined demo and run `npm --prefix north-pier run apple` to serve Soundings alone.

## Independent review and checks

- **Before publishing.** Both handles and DIDs matched on a fresh check. The publisher's two catalogue collections were empty. The [new Soundings reader](../../north-pier/public/publicRecords.js) and independent reviewer each recovered six tracks from the real library. Selecting *North Pier* without an album worked. Selecting the older *Windowlicker* showed no test publisher link.
- **Apple.** In a separate local page the [embedded song](https://embed.music.apple.com/gb/song/281953327) displayed *Windowlicker* and Aphex Twin with a sign-in button. After pressing play the timer advanced from 0:00 through 0:02 to 0:05. It indicated 1:30 total, longer than the [30 seconds in Apple's guide](https://artists.apple.com/support/1117-apple-music-marketing-tools). No fixed length is assumed. Full playback is untested. Soundings leaves playback messages to Apple's frame and provides a direct link alongside it.
- **Offline tests.** The three existing readers accepted the new reference before manager writes were enabled. [Integration tests](../../scripts/apple.test.js) exercised the publication batch, one-click save, reopening the manager, an independent player, an unreachable recording, withdrawal and a replacement source with mocked repository responses. Root `npm run check` passed 199 tests. The separate checks passed 14 in MCP, 83 in Side A and 15 in Soundings. The Soundings tests need loopback for the older local demos.
- **Independent findings.** The reviewer validated the four JSON examples in the Lexicon reference and the six example files. After two clicks on the same track, a late response to the first click could restore a withdrawn source. Each selection now has its own request identity. An encoded path segment could also send the direct link to a different path from the embed. The supported song slug now excludes percent escapes. Both fixes passed regression tests and independent retests. The publisher also explains missing creation permissions.

**Live work remaining.** Finish both Bluesky sign-ins. Publish, save, verify the three public addresses, check the two same-title saves separately and repeat playback in a fresh player with the manager closed. No further record approval is needed.
