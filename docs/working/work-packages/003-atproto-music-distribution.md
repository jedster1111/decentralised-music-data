# 003 · ATProto-native music distribution and interoperability

**Research reviewed · 22 December 2026.** Local branch `codex/003-atproto-music-distribution` starts at `8a9c02675fc7ddab27f4ab1b8a07fbcea2278bea`. Jed chose [artist catalogue design](004a-artist-catalogue.md) as the next step.

## Assessment

**Recommendation for Jed.** Build on plyr.fm’s public `fm.plyr.track` and ordered `fm.plyr.list` records for a read-only experiment. Compare results with [Imprint and Raku](003-public-trace.md#what-can-other-projects-already-do). Where the artist’s host serves public audio, plyr.fm’s search and streaming can be optional. Explore purchase recovery with plyr.fm and Bazaar separately before relying on paid playback. We haven't selected an integration, changed the library or contacted anyone.

We [played two public tracks](003-public-trace.md) from artists’ Personal Data Servers (PDSs) without calling plyr.fm for the audio. One matched the service’s MP3. The other supplied a WAV while the service streamed MP3. A third publication depended on a URL. For a fourth we [followed a public access rule to a Bazaar album](003-purchases.md) and separately verified a sample receipt signature. We didn't test paid access.

### What survives tomorrow?

These are inferences from the linked checks and sources. Assume the original apps, their APIs and their storage disappear. Consider each account host separately.

| Party | If the account hosts survive | If the relevant host also disappears |
| --- | --- | --- |
| Artist | Can recover public records, ordered lists and available audio blobs. A surviving DID and record paths let another app find the catalogue. The artist may need to replace the service that grants access to closed tracks. | Needs independent control of the DID, records and separate copies of audio to restore the same publications. Local masters allow republication even if the original addresses are lost. |
| Listener | Can recover public saves and any retained public receipts. A downloaded file can still play. Side A’s preferred video stays in its browser. Fresh access can depend on the store’s key and an online authoriser. | Losing the listener’s host puts saves, receipt reads and sign-in at risk. Losing the artist’s host can strand a valid purchase. Copies already held locally survive either failure. |
| Independent app | Can resolve a known address, read current records and fetch public blobs. A relay can help find publishers for a new index. The old service’s ranking, counts, availability decisions and audience reach don't follow automatically. | Can use retained data and authorised surviving copies. An address or a content identifier alone cannot recreate a missing file. A new index needs fresh identity and host information. |

**Artist control depends on the upload.** [plyr.fm’s overview](https://docs.plyr.fm/developers/how-it-works/) describes originals on the PDS. Its [upload routing](https://github.com/zzstoatzz/plyr.fm/blob/283e04b25d50b133f623643cd04205b3c55e97c8/core/src/publishing/upload-queue-model.ts#L42-L79), [size limits](https://github.com/zzstoatzz/plyr.fm/blob/283e04b25d50b133f623643cd04205b3c55e97c8/core/src/publishing/track-audio.ts#L4-L6) and [writer](https://github.com/zzstoatzz/plyr.fm/blob/283e04b25d50b133f623643cd04205b3c55e97c8/core/src/publishing/upload-queue.ts#L242-L274) qualify that claim. The client can send open audio directly to the PDS or use plyr.fm storage for conversion or larger files. Above 100 MiB the service can hold the only uploaded original. This storage route keeps downloads enabled. Closed tracks have a 100 MiB limit. Even a surviving upload may be a compressed copy of the master. We didn't upload anything.

**Moving before failure is easier.** [Account migration](https://atproto.com/guides/account-migration) can preserve DID-based addresses by moving the records and redirecting the identity. Blobs travel separately. [Spaces require additional exports](https://github.com/bluesky-social/proposals/blob/9624615ac48b9c77ee1a37967e3dc8c13865dfc9/0016-permissioned-data/README.md#L955-L973) including policy state, repositories and files. A [typical PLC account](https://atproto.com/guides/account-recovery) leaves the only key that can redirect the identity with the PDS. An artist with file backups alone could still lose the address. No migration was attempted.

**Changing distributors.** A new app could index the same artist account. Publishing through a distributor’s account instead changes the address. [Likes](https://github.com/zzstoatzz/plyr.fm/blob/283e04b25d50b133f623643cd04205b3c55e97c8/lexicons/like.json) and [list entries](https://github.com/zzstoatzz/plyr.fm/blob/283e04b25d50b133f623643cd04205b3c55e97c8/lexicons/list.json) in other people’s repositories still point at the old publication. Rebuilding discovery involves finding publishers, following [updates and deletions](https://atproto.com/specs/sync) and making independent moderation and ranking decisions. We saw no guarantee an artist could reach the same listeners.

### The gap to test first

A track’s [AT URI](https://atproto.com/specs/at-uri-scheme) identifies a publication. Its content identifier (CID) identifies one version of the record. The audio blob CID identifies exact bytes. Two encodings of one recording can have different file CIDs.

[*North Pier*](../../../examples/library/track/3jzfcijpj2z2c.json) has no recording ID. A listener-confirmed publication would give a player a starting point. It still wouldn't establish that tomorrow’s audio is the performance they chose. On *Library Music Sampler*, [all 14 addresses resolved but none of the referenced versions matched](003-public-trace.md#can-a-new-app-find-the-album). We couldn't recover the referenced version of *Run* from its PDS. Another album matched 15 out of 15.

Try one read-only comparison with a current match, a changed reference and *North Pier* left unresolved. Show which version the player can substantiate before offering playback. Keep any test choices local. This would tell us when a listener needs to intervene before we consider a shared reference. An [artist’s edition](https://github.com/zzstoatzz/plyr.fm/blob/283e04b25d50b133f623643cd04205b3c55e97c8/app/lexicons/release.json#L8-L41) also differs from our [across-edition release save](../../lexicons.md#catalogue-ids).

## Review and limits

Three researchers examined artist publishing, independent clients and purchase evidence in parallel. The orchestrator compared live responses, played the two open files and verified the sample signature. All external sources were checked on 22 December 2026. The pinned implementations show what the code supports. We didn't establish which revisions every service ran.

An independent reviewer [replayed *Run*](003-public-trace.md#play-run-from-the-artists-host), confirmed identical bytes and file CIDs from both hosts, and reproduced both album comparisons and the missing historical version. They also confirmed the public Bazaar rule and product. Their review clarified which album records include versions, how moderation affects access and which replay steps check the complete file. No blockers remained. They didn't repeat the sample signature check.

We didn't test a browser player for these files, a purchase, protected playback, migration or an outage. We didn't sign in or publish records.

**Local checks.** `npm run check` passed 131 manager tests and the build. `npm --prefix mcp run check` passed 13 tests and `npm --prefix player run check` passed 36, both with builds. These checks cover the existing applications. They don't exercise the external services. The [known manager validation differences](001-library-mcp.md#findings) remain.

## Original brief

### Decision this research should inform

Can we build on an existing AT Protocol music project while keeping artists in control of their catalogue and listeners in control of their library? Recommend what to reuse, where interoperability needs work and the smallest experiment that would settle the most important uncertainty.

Imagine a small band selling an album directly. A fan wants those songs in their everyday listening queue alongside music from elsewhere. If the original marketplace closes, what could the band, the listener and a new player each recover? Consider the case where the app disappears but the PDS remains, then identify what also depends on the host staying online.

### Four questions

1. **Existing projects.** Start with [plyr.fm's Lexicons](https://docs.plyr.fm/lexicons/overview/) and [architecture](https://docs.plyr.fm/developers/how-it-works/). Look for other relevant ATProto implementations. Which records, tools or projects could we use today? Treat non-ATProto projects as comparisons.
2. **Artist control.** Where are recording metadata, original audio, playable copies and access rules held? Can an artist change hosts or distributors, retain the recording's identity and still reach listeners? Which monetisation choices can the artist actually make?
3. **Listener control.** Separate a save, a preferred performance, evidence of purchase and permission to stream. Could a different player honour a purchase or an active subscription? What must remain private, and who would still have to be online?
4. **Independent players.** What can a developer reconstruct, discover and play using public records and documented interfaces? Which steps require a specific index, hosting service, account or private agreement? Can a replacement service reproduce them?

### Practical checks

- Trace one real, openly playable artist track from its AT URI to the public record on the artist's PDS. Compare what a client can obtain directly with what the original service supplies. Record the steps, dependencies and observed result. Distinguish finding a URL from successfully playing audio. If a step fails, show where and why, or mark the cause unknown.
- Compare that trace with the fictional [North Pier save](../../../examples/library/track/3jzfcijpj2z2c.json) and the [library example](../../lexicons.md#a-track-with-no-known-id). The save has a title and artist credit but no catalogue ID. What would let a player reliably connect it to an artist's publication? A matching name alone cannot establish identity.
- Walk through a hypothetical purchase of *North Pier* using the [distribution notes](../music-distribution.md). Identify who could verify the purchase after the storefront closes and who could still supply the audio. Label untested steps explicitly.

Keep live checks read-only and use publicly accessible material. Leave publishing, purchases, paid access tests, new application code and shared record changes for separate decisions. Surface concrete gaps before proposing a new format.

### Research and review

Give research agents distinct questions and have the orchestrator combine the evidence. A separate reviewer should try to reproduce the public trace and challenge the strongest claims about portability. Tell Jed when work changes hands and what each agent is checking.

Write a short assessment in this file or link it here. Include a comparison showing what each party retains, what depends on the original service and what another client could recover. Cite dated primary sources and distinguish direct observations, documented behaviour, assumptions and unresolved questions.

Close with a recommendation on whether to integrate, collaborate or investigate a gap independently. Record review findings and limits. Update the [handoff](../implementation-plan.md) with one or two possible demos, what each would teach us and the question for Jed. Leave the next experiment and merge for Jed to decide.
