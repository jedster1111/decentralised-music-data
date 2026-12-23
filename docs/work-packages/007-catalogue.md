# 007 · An independent music catalogue

**Planning only.** Local branch `codex/007-catalogue-plan` starts at `bd0482f6bae1111ba781ed85df164cea6e513027` on `main`. The [product goal](../decisions.md#independent-music-catalogue) is agreed. The five briefs below are proposals. Each needs its own go-ahead.

## The demo we want

With Player closed, a developer uses the Catalogue API to find The Tide Tables, choose a release and read its tracks. A listener does the same in Player. The band publishes a single through Artist. After the index catches up, both clients find the same recording AT URI. The listener can save it. Closing Catalogue leaves the public library readable.

For this plan, a separate app means an independently runnable service with a documented read API. A command-line HTTP client is enough to demonstrate independent use. A separate Catalogue website, hosting and opening up the test accounts can wait.

## Proposed work packages

| Package | Demo | What we decide afterwards |
| --- | --- | --- |
| [007A · Observe Tap](007a-observe-tap.md) | Watch the test publisher's existing music and one edit arrive. | Is Tap practical on our development machine? |
| [007B · Rebuild the catalogue](007b-catalogue-index.md) | Inspect a recording after an interruption and a fresh rebuild. | Can we trust this copy enough to serve it? |
| [007C · Query Catalogue](007c-catalogue-api.md) | Use plain HTTP requests to find a publisher, releases and tracks. | Is the response useful to an independent client? |
| [007D · Discover publishers](007d-discover-publishers.md) | Find the existing publisher on a clean start without a DID list. | Should a profile determine who appears in search? |
| [007E · Browse in Player](007e-player-catalogue.md) | Find a band, save its new recording and check the library during an outage. | What should a listener be able to find next? |

**Suggested order.** A → B → C gives us an independent service for a configured publisher. D and E both depend on C. If discovery is slow or unreliable, E can still run with C's configured publisher. Say which mode the demo used. Searching the local index and discovering new repositories are separate claims.

## What each app would own

- **Artist** continues publishing and verifying its own records directly on the publisher's PDS.
- **Tap** would send the existing public catalogue records and subsequent changes to Catalogue. Start with one DID. Test automatic discovery separately. See the [server](https://github.com/bluesky-social/indigo/blob/main/cmd/tap/README.md) and [TypeScript client](https://github.com/bluesky-social/atproto/blob/main/packages/tap/README.md).
- **Catalogue** would run as a Node/TypeScript app with one process consuming events and answering queries. Try a local SQLite index separate from Tap's own state. Keep the original record addresses so another implementation can rebuild the same view. Catalogue needs no listener data or write credentials.
- **Player** would ask Catalogue for artist and release information. Keep existing direct library reads, write checks and playback lookups during this trial. The index can lag behind an edit.

These are proposed experiment boundaries. Keep the [existing Lexicons](../lexicons.md#artist-catalogue). Bring concrete record-format problems back to Jed before changing anything. The [006 read path](../../shared/catalogue.ts) assumes a single publisher and one track per release. Keep those limits out of the new service.

## Where should MusicBrainz fit?

Try leaving [MusicBrainz search](../../apps/player/search/catalogueRequest.ts) and [YouTube discovery](../../apps/player/playback/discovery.ts) in Player throughout 007. That gives us a working comparison and lets us test Catalogue outages independently. It leaves open how other clients would find music outside our index.

| Later option | Benefit | Cost |
| --- | --- | --- |
| Player queries both sources | Each player can choose its providers. MusicBrainz search still works if Catalogue stops. | Each client has to combine results and manage requests. |
| Catalogue also queries MusicBrainz | Clients can share search behaviour, caching and request scheduling. | The service has to handle a shared request budget, provider failures and source attribution. |

One search box could use either approach. A missing profile only tells us what this index found. An artist might appear in both sources. In our [test release](../../examples/catalogue/release/3n5byzkyd4l2i.json), The Tide Tables published *Windowlicker* and credited Aphex Twin. That credit alone establishes neither an ATProto profile nor a MusicBrainz match. Keep publisher, credit and source identifiers visible. Never merge by name.

**Possible follow-up after 007.** Try a search for The Tide Tables, one for Radiohead and one where both sources return the same name. Decide whether a second client should get both sets of results from one API. Keep playback link discovery a separate choice.

## How to orchestrate one package

Start a fresh chat from the agreed base for each package. For example, once ready to begin A, Jed can send the following.

> Orchestrate [007A](007a-observe-tap.md) only. Follow AGENTS.md and the [007 guide](007-catalogue.md). Brief an implementation agent and a separate reviewer, coordinate fixes, reproduce the demo and bring me the evidence. Stop before 007B.

1. **Orchestrator** checks the working tree, records the actual local feature branch and starting commit in the selected brief, then tells Jed who owns the next step. Use the agreed predecessor's result even if it is still local. Leave merging to Jed.
2. **Implementation agent** works only on that brief. Supply the preceding demo, entry points and acceptance checks. Ask for focused tests, exact run commands, observed results and small reviewed commits.
3. **Independent reviewer** gets the brief and full diff from the starting commit. Ask them to reproduce the demo, challenge the specific failure case and report evidence. Coordinate any live edits so two agents never change the same record concurrently.
4. **Orchestrator** routes fixes back, checks the result independently and runs `npm run check` plus any separate Catalogue checks. Review validation, duplication, responsibilities and missing tests. Update [client support](../lexicons.md#current-app-support) if it changed. Keep live evidence distinct from offline tests.
5. Append results, fixes, limitations, how to retry and the next question to the package. Refresh the [handoff](../implementation-plan.md), record agreed decisions, review the staged diff, commit and report status. Let Jed try the demo before starting another package.
