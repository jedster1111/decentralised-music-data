# 004A · Design an artist-controlled catalogue

**Design and independent review complete.** Local branch `codex/004a-artist-catalogue` starts at `d301c381d264b915ca6027cd87912e5f4bcbf2d1` on the 003 branch.

## The question

The Tide Tables publish *North Pier* on an album and a single. They change distributors a year later. What would an independent player need to recognise the same studio recording, find the new source and keep the listener's save intact?

**Answer in the draft.** Start with the band's [recording address A](../artist-catalogue.md#how-releases-follow-a-recording). Follow it from either tracklist to [the changing source list](../artist-catalogue.md#a-year-later). The listener can keep the same reference throughout. This depends on the band maintaining A and the player understanding at least one current source to attempt playback. The [existing save](../../../examples/library/track/3jzfcijpj2z2c.json) still lacks that reference.

## Starting points

- The artist can publish a catalogue and declare availability from their own AT Protocol repository, including sources that don't use ATProto. Hosting the audio is a separate responsibility.
- A player can use a listener's preferences and evidence of a purchase when choosing a source. The source decides whether to grant playback. Leave the storage and verification of purchase evidence open.
- Use [003's public trace](003-public-trace.md) and [access findings](003-purchases.md) to challenge the design. Assess relevant existing Lexicons on their merits. We haven't committed to plyr.fm, a new namespace or a record layout.

## Design agreed with Jed

The [catalogue draft](../artist-catalogue.md) covers one DID per independently managed artist identity, [guest credits on *The Crossing*](../artist-catalogue.md#who-performed-on-the-crossing), [two editions of *Low Water*](../artist-catalogue.md#each-edition-has-its-own-running-order) and [the sources embedded in *North Pier*](../artist-catalogue.md#where-can-i-hear-north-pier). Releases follow recordings by DID-based AT URI. The source fields are illustrative.

**What a source means.** Jed chose [stable item references](../artist-catalogue.md#what-makes-a-useful-reference) for the first draft. A client can offer to open a shop's track page or use a provider integration it understands. Actions and artist preferences are outside the first design. A link to the anniversary edition alone wouldn't distinguish the remaster from the two bonus performances.

**If availability needs to move later.** A [sidecar](https://atproto.com/specs/record-key) could hold the whole list under the same record key in a separate collection. A migration would need to preserve the recording address and account for older readers that only see embedded sources. If both lists exist, readers need to know which is current, especially when an artist withdraws a source.

**Deferred by Jed.** Leave band membership and account management for later. Jed flagged book club membership patterns as a possible comparison when we return to that question.

## Walk through the examples

| Example | What a reader should be able to explain |
| --- | --- |
| *Low Water* album and *North Pier* single | How both include the same studio recording, while acoustic and live takes remain distinct. |
| *The Crossing* with a guest | Who published the recording and who performed on it. |
| Two sources, then one, then none | How to find a direct URL or external service reference without losing the recording when availability changes. |
| [Existing North Pier save](../../../examples/library/track/3jzfcijpj2z2c.json) | What can be inferred without a catalogue ID, what needs listener confirmation and what the library draft at the time could not yet express (see [current fields](../../lexicons.md#fields)). |

## Research · Ordered releases

A research agent checked the definitions pinned in 003 against the two *Low Water* editions. Both can list 10 and 12 tracks in order and share nine references. Consider what happens if the band corrects the title of *The Crossing* after both editions appear.

- [`fm.plyr.release`](https://github.com/zzstoatzz/plyr.fm/blob/283e04b25d50b133f623643cd04205b3c55e97c8/app/lexicons/release.json#L8-L56) supports separate editions with optional grouping. Its [track entries](https://github.com/zzstoatzz/plyr.fm/blob/283e04b25d50b133f623643cd04205b3c55e97c8/app/lexicons/release.json#L87-L93) reference an AT URI. Both editions can follow the correction at the same address. The definition assumes [`fm.plyr.track`](https://github.com/zzstoatzz/plyr.fm/blob/283e04b25d50b133f623643cd04205b3c55e97c8/lexicons/track.json#L11-L40), whose artist field describes the uploader. That field alone can't describe the band's ordered credit with Kai.
- [`fm.plyr.list`](https://github.com/zzstoatzz/plyr.fm/blob/283e04b25d50b133f623643cd04205b3c55e97c8/lexicons/list.json#L24-L55) uses [the URI and record CID](https://github.com/bluesky-social/atproto/blob/main/lexicons/com/atproto/repo/strongRef.json). Both lists would still reference the earlier version after that edit. As [003 found](003-public-trace.md#can-a-new-app-find-the-album), a changed record CID alone cannot tell us whether the audio changed.

The URI-only approach in `fm.plyr.release` matches [the tracklist decision](../artist-catalogue.md#how-releases-follow-a-recording). We haven't selected a Lexicon or tested how existing players handle these examples.

## Research · Recording sources and credits

A research agent checked the same revisions as 003. Neither definition describes the band's list of independent playback sources.

- [`fm.plyr.track`](https://github.com/zzstoatzz/plyr.fm/blob/283e04b25d50b133f623643cd04205b3c55e97c8/lexicons/track.json#L11-L59) allows a direct audio URL. The source fields can all be absent, though the record still requires a file type and upload date. Its [featured artist entries](https://github.com/zzstoatzz/plyr.fm/blob/283e04b25d50b133f623643cd04205b3c55e97c8/lexicons/track.json#L169-L190) require a DID, which Kai initially lacks.
- [`cafe.thunderbird.audio.track`](https://github.com/pyxorium/audio-tracks/blob/768601d557f124eafe89166cfb09e4567fb564de/lexicons/cafe.thunderbird.audio.track.json#L8-L68) gives the performer a single text field and requires an audio blob. The band couldn't use it to keep *North Pier* published with no audio attached.

These are limits of the fields in the inspected definitions. We haven't tested extensions or how clients handle missing audio.

## Research · What a link tells a player

[Bandcamp's streaming guidance](https://get.bandcamp.help/en/articles/15263360-what-are-streaming-limits-on-bandcamp) describes listening before purchase and lets artists restrict streaming. One page can serve both purposes. [Apple's catalogue lookup](https://developer.apple.com/documentation/applemusicapi/get-a-catalog-song) takes a storefront and song ID. A player using [MusicKit](https://developer.apple.com/musickit/) still checks the listener's subscription for playback. These are documented examples. We didn't test either service.

## Independent review

The reviewer reconstructed all three releases from the [draft](../artist-catalogue.md), matched 23 positions to 13 recordings and verified the nine shared recordings between album editions. They distinguished the band's publication from Kai's guest credit and followed A from two sources to one, then none, then a new distributor. We each parsed the five catalogue examples and three source updates locally. The listener example came later and is covered by the checks below. No records were published and no playback or migration was tested.

The review prompted two clarifications. An unfamiliar HTTPS link alone can't promise a **Buy** or **Play** action. A provider can change the audio behind a reference without changing the band's record CID.

## Listener reference check

Jed agreed that a listener can [choose an artist's recording directly](../artist-catalogue.md#how-a-listener-can-save-north-pier-directly). The existing library uses domain-prefixed catalogue IDs. The [manager](../../../shared/identifiers.ts), [MCP server](../../../mcp/src/saves.ts) and [player](006-player-artist.md#earlier-apps) split each ID at the first colon. In a bare AT URI they read `at` as the catalogue domain and reject it.

We ran the three existing readers locally against simulated repository responses, varying only an in-memory copy of the [example save](../../../examples/library/track/3jzfcijpj2z2c.json). In this table, `URI` stands for the full `at://did:web:tidetables.example/example.music.recording/A` string.

| Input | Result in all three readers | Manager's catalogue ID index |
| --- | --- | --- |
| Original title and credit | Read the save | No entry |
| Bare URI in `catalogueIds` | Skipped the whole save | No entry |
| Synthetic MusicBrainz recording ID alone | Read the save | Indexed one ID |
| Synthetic MusicBrainz ID and bare URI, in either order | Skipped the whole save | No entry |
| `catalogue.example:` followed by the URI in `catalogueIds` | Read the save and retained the string | Indexed the full string |
| URI in an extra `recordingUri` field | Read the save and retained the field | No entry |

The [generated schema's string constraints](../../../lexicons/uk/co/jedthompson/music/library/defs.json) accepted the example AT URI in all three clients. Each reader's additional domain check rejected it. The two alternatives also kept the save readable alongside the synthetic MusicBrainz ID. Neither taught the clients how to resolve the link. The prefix is fictional and the field name is exploratory. No saves were written and the shared library is unchanged.

### One list, two kinds of identifier

**Agreed direction for a later library experiment.** Jed chose [one list of recording identifiers](../artist-catalogue.md#one-list-of-recording-identifiers). Extend a track's top-level `catalogueIds` to accept a DID-based AT URI for an artist's recording alongside existing domain-prefixed IDs. A player could consult the artist's record first for current sources regardless of where the URI appears in the list. The distributor's AT URI in `sources` serves a different purpose. Checking the `at://` prefix alone wouldn't distinguish them.

We also tried the [manager's index](../../../apps/player/library/membership.ts) in isolation with two synthetic saves, bypassing input validation for this check. Each recording URI retrieved just its own save. Giving A and B a shared MusicBrainz ID made a lookup by that ID return both. Under the [library's existing rule](../../lexicons.md#catalogue-ids), an ID that covers both masters is too broad to include as an exact match for either.

**Compatibility trade-off.** Test readers before enabling writes. Check parsing, display, matching and source lookup, including when the artist's repository is offline. Unmodified readers will still skip new saves containing a bare AT URI. The manager, MCP server and player each validate IDs separately. Test the same examples in each, including a distributor URI supplied by mistake and an unrelated ATProto record. A migration remains untested.

## Recommendation

Reuse DID-based AT URIs, the ordered references illustrated by `fm.plyr.release` and the library's credit conventions. Explore a recording definition that can retain the guest's name without a DID and the recording without hosted audio. Before choosing a format for publication, test that a second reader recognises the same recording after a distributor change, handles an unfamiliar provider and keeps the recording visible when no source remains.

See the [handoff](../implementation-plan.md). Production Lexicons, shared save changes, public writes, audio hosting, applications and payment or access protocols remain outside 004A.
