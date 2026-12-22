# 005 · Follow a saved recording to Apple Music

**Draft for Jed.** Local branch `codex/005-public-records` starts at `497724b0185d28322440f4885adc8244cbbfafa0` on 004D. Planning only. Implementation and public writes await agreement.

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

**Example only.** This excerpt uses [*Windowlicker* by Aphex Twin](https://music.apple.com/gb/song/281953327). The player recognises the song URL and builds the embed. The artist can use the same field for another service later.

```json
{
  "sources": [
    { "url": "https://music.apple.com/gb/song/281953327" }
  ]
}
```

**Open choice for Jed.** Which Apple Music song should the test account reference publicly? We have no verified link for the fictional *North Pier*. If we use *Windowlicker*, label the release as a test, credit Aphex Twin and identify The Tide Tables only as the test publisher. The new save would sit alongside the existing MusicBrainz save. Keep them distinct by address and leave both existing tracks untouched.

## Test accounts

| Role | Handle | DID |
| --- | --- | --- |
| Artist | `thetidetables.bsky.social` | [`did:plc:ghxhnq7kuk2yazw23k3tnoau`](https://plc.directory/did:plc:ghxhnq7kuk2yazw23k3tnoau) |
| Listener | `music-data-test.bsky.social` | [`did:plc:jjo5byrotxycqwottwh2tlfd`](https://plc.directory/did:plc:jjo5byrotxycqwottwh2tlfd) |

Both handles resolved back to the expected DIDs and their PDSs confirmed them. The artist had no collections under `uk.co.jedthompson.music`. Before publishing, agree the exact public records with Jed and check the signed-in DID for each write. Keep artist and listener sessions separate.

## What we already checked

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
