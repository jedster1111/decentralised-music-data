# 007 · An independent music catalogue

**Complete.** Jed asked for all five packages in sequence, starting from the plan at `1e731d5` on `codex/007-catalogue-plan`. Each package has a local branch based on the preceding result. See the [handoff](../implementation-plan.md) for the demo and [decisions](../decisions.md#independent-music-catalogue) for the rationale.

## The demo

A developer can [find The Tide Tables and read a release](../../../apps/catalogue/api.md) without either frontend. A listener can [do the same in Player](007e-player-catalogue.md#try-it-locally). In the [live trial](007e-player-catalogue.md#live-trial--23-december-2026), Artist published a single. The API, Player and the listener's public save all identified the same recording. With Catalogue stopped, the library stayed readable and the save followed the artist's new link.

For this plan, a separate app means an independently runnable service with a documented read API. A command-line HTTP client is enough to demonstrate independent use. A separate Catalogue website, hosting and opening up the test accounts can wait.

## Work packages

| Package | Demo | What we decide afterwards |
| --- | --- | --- |
| [007A · Observe Tap](007a-observe-tap.md) | Watch the test publisher's existing music and one edit arrive. | Is Tap practical on our development machine? |
| [007B · Rebuild the catalogue](007b-catalogue-index.md) | Inspect a recording after an interruption and a fresh rebuild. | Can we trust this copy enough to serve it? |
| [007C · Query Catalogue](007c-catalogue-api.md) | Use plain HTTP requests to find a publisher, releases and tracks. | Is the response useful to an independent client? |
| [007D · Discover publishers](007d-discover-publishers.md) | Find the existing publisher on a clean start without a DID list. | Should a profile determine who appears in search? |
| [007E · Browse in Player](007e-player-catalogue.md) | Find a band, save its new recording and check the library during an outage. | What should a listener be able to find next? |

**Order.** A through C used a configured publisher. D discovered the existing publisher by profile and E used that discovery index. A search reads the local index. It cannot tell us whether Tap has found every publisher.

## How the catalogue works

- **Artist** continues publishing and verifying its own records directly on the publisher's PDS.
- **Tap** sends existing public records and subsequent changes through its [TypeScript client](https://github.com/bluesky-social/atproto/blob/main/packages/tap/README.md). Use a configured DID or [discover repositories by profile](007d-discover-publishers.md#try-it-locally).
- **Catalogue** validates the records and keeps their addresses, CIDs and values in SQLite. One Node process consumes events and serves the [read API](../../../apps/catalogue/api.md). It can also serve the last copy with Tap stopped. It needs no listener data or write credentials.
- **Player** can ask Catalogue for artists and releases. Direct library reads, write checks and playback lookups stay independent because the index can lag behind an edit.

The [record Lexicons](../../lexicons.md#artist-catalogue) are unchanged. The [006 read path](../../../shared/catalogue.ts) assumes a single publisher and one track per release. [Catalogue tests](../../../apps/catalogue/api.test.ts) cover multiple publishers and ordered releases with missing or repeated recordings.

## Where should MusicBrainz fit?

[MusicBrainz search](../../../apps/player/search/catalogueRequest.ts) and [YouTube discovery](../../../apps/player/playback/discovery.ts) stay in Player during 007. That lets us test Catalogue outages independently. How other clients find music outside our index remains open.

| Later option | Benefit | Cost |
| --- | --- | --- |
| Player queries both sources | Each player can choose its providers. MusicBrainz search still works if Catalogue stops. | Each client has to combine results and manage requests. |
| Catalogue also queries MusicBrainz | Clients can share search behaviour, caching and request scheduling. | The service has to handle a shared request budget, provider failures and source attribution. |

One search box could use either approach. A missing profile only tells us what this index found. An artist might appear in both sources. In our [test release](../../../examples/catalogue/release/3n5byzkyd4l2i.json), The Tide Tables published *Windowlicker* and credited Aphex Twin. That credit alone establishes neither an ATProto profile nor a MusicBrainz match. Keep publisher, credit and source identifiers visible. Never merge by name.

**Possible follow-up after 007.** Try a search for The Tide Tables, one for Radiohead and one where both sources return the same name. Decide whether a second client should get both sets of results from one API. Keep playback link discovery a separate choice.

## How to orchestrate one package

One lead coordinates the whole workstream, handles browser verification and brings consequential questions to Jed. A fresh package lead coordinates an implementer and a separate reviewer for each brief. Only the workstream lead makes live edits.

1. **Orchestrator** checks the working tree, records the actual local feature branch and starting commit in the selected brief, then tells Jed who owns the next step. Use the agreed predecessor's result even if it is still local. Leave merging to Jed.
2. **Implementation agent** works only on that brief. Supply the preceding demo, entry points and acceptance checks. Ask for focused tests, exact run commands, observed results and small reviewed commits.
3. **Independent reviewer** gets the brief and full diff from the starting commit. Ask them to reproduce the demo, challenge the specific failure case and report evidence. Coordinate any live edits so two agents never change the same record concurrently.
4. **Orchestrator** routes fixes back, checks the result independently and runs `npm run check` plus any separate Catalogue checks. Review validation, duplication, responsibilities and missing tests. Update [client support](../../lexicons.md#current-app-support) if it changed. Keep live evidence distinct from offline tests.
5. Append results, fixes, limitations, how to retry and the next question to the package. Refresh the [handoff](../implementation-plan.md), record agreed decisions, review the staged diff, commit and report status. Pass the resulting commit and any gaps to the next lead.
