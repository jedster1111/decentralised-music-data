# 007C · Find an artist and open a release over HTTP

**Complete.** Local branch `codex/007c-catalogue-api` starts at `98bfd2a748a65200cab963b4fa642f914bb80fab` on [007B](007b-catalogue-index.md)'s `codex/007b-catalogue-index`. Follow the [007 orchestration guide](007-catalogue.md#how-to-orchestrate-one-package). Jed left the choice of query interface to the workstream lead. We'll try [plain HTTP and JSON](../decisions.md#independent-music-catalogue).

**Question.** Can a developer use Catalogue with no Player code, account or access to Tap?

## Scope

Give Catalogue a documented, read-only API over its own index. Keep the configured publisher for the live demo. Before settling the public interface, show Jed one example query as ordinary HTTP/JSON and as a Lexicon-defined XRPC query. The first is quick to try. The second gives independent clients a machine-readable contract. Choose one for the experiment.

| Client action | Minimum information to return |
| --- | --- |
| Search profile names for “tide” | Matching artist names and publisher DIDs |
| Open a publisher by DID | Profile and published releases with release AT URIs and titles |
| Open a release by AT URI | Publisher, release credit and ordered track positions with recording AT URIs, titles, credits and available source links |

Keep tracklists useful when a recording is missing. Preserve its position and address. Distinguish an unresolved reference from a valid recording with zero sources. Resolve default and explicit credits independently using the [credit rules](../../lexicons.md#where-the-credit-comes-from). Defer MusicBrainz, publishing, Player integration and a separate website.

## Demo and acceptance

1. Close both frontends. Run documented command-line requests using just the service address and “tide”. Follow returned IDs through to *North Pier*. Compare its track URI and sources with the publisher's public record.
2. Show *Windowlicker* under the publishing account with the explicit Aphex Twin credit. Confirm this credit alone creates no Aphex Twin profile. A name with no matches returns a successful empty result. An unavailable index gives a distinguishable failure.
3. Give the reviewer the API documentation alone to repeat the lookup. Demonstrate that a request can be served from the index without contacting a PDS or exposing Tap to the caller.

**Reviewer challenge.** Use offline tests for two publishers with identical names and record keys, a profile rename, a multi-track release with a repeated URI and a missing middle recording. Check malformed identifiers and absent releases. The [existing helper](../../../shared/catalogue.ts) restricts reads to one publisher's singles.

**Handoff.** Save runnable requests and observed responses. Ask if another client has enough information. [007D](007d-discover-publishers.md) and [007E](007e-player-catalogue.md) can now be tried separately.

## Checkpoint · 23 December 2026

We served `.catalogue/rebuild.sqlite` locally. For a [local index](../../running-catalogue.md), choose the loopback address in the [PowerShell walkthrough](../../../apps/catalogue/api.md#follow-a-release). The reviewer repeated the lookup from that guide alone. Tap was stopped. The HTTP handlers read only SQLite. No sign-in, listener records or frontend were involved.

“tide” returned The Tide Tables, `did:plc:ghxhnq7kuk2yazw23k3tnoau`. The two indexed releases gave these results. Each had one track.

| Release and key | Recording and key | Release and recording credit | Source |
| --- | --- | --- | --- |
| North Pier (Single) · `3n5c54naqvl2l` | Loud Bark · `3n5c54naqvk2l` | The Tide Tables | [YouTube](https://youtu.be/KTAQLbhdLYg) |
| Windowlicker (005 test release) · `3n5byzkyd4l2i` | Windowlicker · `3n5byzkyd4k2i` | Aphex Twin | [Apple Music](https://music.apple.com/gb/song/281953327) |

The [public recording](https://pds-e09a0bfc.us-east.host.bsky.network/xrpc/com.atproto.repo.getRecord?repo=did:plc:ghxhnq7kuk2yazw23k3tnoau&collection=uk.co.jedthompson.music.catalogue.recording&rkey=3n5c54naqvk2l) matched the API's full recording URI, title and YouTube link. Searches for “Aphex Twin” and an invented name both returned HTTP 200 and `{"artists":[]}`.

`npm run check` passed all 255 tests and both frontend builds. [Offline tests](../../../apps/catalogue/api.test.ts) cover duplicate names and keys across publishers, renames, repeated and missing tracks, no links, malformed input, absent releases and a failed index read (503). The live check used the retained index. Combined Tap and HTTP operation still needs verification. Search scans indexed profiles without pagination.

The reviewer found no blocking issue, passed 14 Catalogue tests and independently reproduced the duplicate publisher names, matching keys, repeated track, missing middle recording and empty sources in memory. The remaining failures were covered by the suite.

**Question for Jed.** Does another client have enough information to show a release when a track is missing?
