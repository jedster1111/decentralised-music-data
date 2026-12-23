# 007C · Find an artist and open a release over HTTP

**Agreed.** Local branch `codex/007c-catalogue-api` starts at `98bfd2a748a65200cab963b4fa642f914bb80fab` on [007B](007b-catalogue-index.md)'s `codex/007b-catalogue-index`. Follow the [007 orchestration guide](007-catalogue.md#how-to-orchestrate-one-package). Jed left the choice of query interface to the workstream lead. We'll try [plain HTTP and JSON](../decisions.md#independent-music-catalogue).

**Question.** Can a developer use Catalogue with no Player code, account or access to Tap?

## Scope

Give Catalogue a documented, read-only API over its own index. Keep the configured publisher for the live demo. Before settling the public interface, show Jed one example query as ordinary HTTP/JSON and as a Lexicon-defined XRPC query. The first is quick to try. The second gives independent clients a machine-readable contract. Choose one for the experiment.

| Client action | Minimum information to return |
| --- | --- |
| Search profile names for “tide” | Matching artist names and publisher DIDs |
| Open a publisher by DID | Profile and published releases with release AT URIs and titles |
| Open a release by AT URI | Publisher, release credit and ordered track positions with recording AT URIs, titles, credits and available source links |

Keep tracklists useful when a recording is missing. Preserve its position and address. Distinguish an unresolved reference from a valid recording with zero sources. Resolve default and explicit credits independently using the [credit rules](../lexicons.md#where-the-credit-comes-from). Defer MusicBrainz, publishing, Player integration and a separate website.

## Demo and acceptance

1. Close both frontends. Run documented command-line requests using just the service address and “tide”. Follow returned IDs through to *North Pier*. Compare its track URI and sources with the publisher's public record.
2. Show *Windowlicker* under the publishing account with the explicit Aphex Twin credit. Confirm this credit alone creates no Aphex Twin profile. A name with no matches returns a successful empty result. An unavailable index gives a distinguishable failure.
3. Give the reviewer the API documentation alone to repeat the lookup. Demonstrate that a request can be served from the index without contacting a PDS or exposing Tap to the caller.

**Reviewer challenge.** Use offline tests for two publishers with identical names and record keys, a profile rename, a multi-track release with a repeated URI and a missing middle recording. Check malformed identifiers and absent releases. The [existing helper](../../shared/catalogue.ts) restricts reads to one publisher's singles.

**Handoff.** Save runnable requests and observed responses. Ask if another client has enough information. [007D](007d-discover-publishers.md) and [007E](007e-player-catalogue.md) can now be tried separately.
