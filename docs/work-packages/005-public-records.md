# 005 · Play a public save from the artist's PDS

**Draft for discussion.** Local branch `codex/005-public-records` starts at `497724b0185d28322440f4885adc8244cbbfafa0` on 004D. No implementation or publication yet.

Can I save a track from a band's real AT Protocol repository, close the manager and hear the band's uploaded audio in a fresh player using only my public library as the starting point?

## Test accounts

| Role | Handle | DID |
| --- | --- | --- |
| Artist | `thetidetables.bsky.social` | [`did:plc:ghxhnq7kuk2yazw23k3tnoau`](https://plc.directory/did:plc:ghxhnq7kuk2yazw23k3tnoau) |
| Listener | `music-data-test.bsky.social` | [`did:plc:jjo5byrotxycqwottwh2tlfd`](https://plc.directory/did:plc:jjo5byrotxycqwottwh2tlfd) |

We resolved both handles, checked the reverse links in their DID documents and confirmed each identity with its PDS. At planning time the listener had all three [library collections](../lexicons.md#record-types). The artist had no collections under `uk.co.jedthompson.music`. These checks required no sign-in.

## Proposed walkthrough

1. **Publish as The Tide Tables.** Use a separate test account and the [original 20-second studio clip](../../north-pier/render-audio.js). Upload the WAV to the artist's PDS. Include the returned blob reference in the recording's sources. Publish the *North Pier* single with one track pointing to that recording by DID-based AT URI.
2. **Save as the listener.** Browse the single in the manager as `music-data-test.bsky.social`. Create a fresh track with display details and the recording URI in its top-level `catalogueIds`. Read the save back from the PDS. Saving again should find the same address. Leave the existing unmatched *North Pier* alone. Title and credit cannot identify a particular performance.
3. **Play in Soundings.** Close the manager and start a fresh player. Select the linked save. Follow its recording URI to the artist's current record, then fetch the audio with the artist DID and blob CID. Show the listener address, artist address and file CID so Jed can check each step. No fixtures or local audio fallback.

The [AT Protocol blob specification](https://atproto.com/specs/blob) describes how a public record makes a blob downloadable. Soundings can use a small local proxy to serve the downloaded audio to the browser. Limit it to the test artist and the audio referenced by the selected recording. Keep file identifiers and delivery URLs out of the listener's save.

## What we checked before planning

- **Live read.** The [MCP demo](../../mcp/demo.mjs) returned one artist, two releases and six tracks without issues. The [public North Pier save](https://scalycap.us-west.host.bsky.network/xrpc/com.atproto.repo.getRecord?repo=did%3Aplc%3Ajjo5byrotxycqwottwh2tlfd&collection=uk.co.jedthompson.music.library.track&rkey=3n525uouti32z) contains only its type, title and credit.
- **Local replay.** Feeding those six public tracks to [Soundings](../../north-pier/public/library.js) in jsdom displayed zero tracks. Both *North Pier* and *Bohemian Rhapsody* lack a release. The four tracks with releases displayed together. The player also assumes credits are present. Both fields are optional.
- **Local validation.** Replacing `example.music.recording` with `uk.co.jedthompson.music.catalogue.recording` in a test save caused the manager, MCP and Side A to reject it. The [manager's write checks](../../src/library/recordingWrites.test.ts) also deliberately block the trial URI. Root `npm run check` passed 177 tests.

## Scope to agree with Jed

Choose the artist collection names and review one example of each record before adopting a shared format. The proposed single keeps this first test to one audio upload. A full album, changing distributors, matching older saves and migration can stay outside 005. [Pre-release clients can change together](../decisions.md#artist-catalogue-design).

Before publication, check each signed-in DID against the table and agree the exact public writes with Jed. The clip and records will be publicly copyable. Keep artist publishing credentials separate from the listener session.

## How to verify it

- Test all three [library readers](004c-reader-interoperability.md#try-it-offline) against the proposed URI before enabling the [manager](../../src/library/publishSave.ts) to write it. Check duplicate detection by full URI, failed writes and retries. Add regression tests for missing credits and release, and for a failed artist lookup leaving the save visible.
- Run `npm run check` and the separate checks for `mcp`, `player` and `north-pier`. Keep automated tests offline.
- In a fresh browser session, verify that the saved recording resolves without manager state. Compare the fetched audio with the uploaded file and observe playback time advancing. Record the public addresses, the actual requests and any local infrastructure needed. Have an independent reviewer repeat the journey before handoff.
