# Music Lexicon reference

The [Lexicons](../lexicons/uk/co/jedthompson/music/) describe a listener's public library and an [artist catalogue](#artist-catalogue). The listener keeps one record per explicit save. The account that publishes the profile, recordings and release editions is the **publisher**. In the [demo](architecture.md), the band publishes its own catalogue.

[Record types](#record-types) · [Fields](#fields) · [Artist credits](#artist-credits) · [Release context](#release-context) · [Catalogue IDs](#catalogue-ids) · [Examples](#examples) · [Artist catalogue](#artist-catalogue) · [Current app support](#current-app-support)

## Record types

The listener publishes each record in the collection named by its `$type`. Select a type to open its JSON schema.

| Collection and `$type` | What the listener keeps | Example |
| --- | --- | --- |
| [`uk.co.jedthompson.music.library.artist`](../lexicons/uk/co/jedthompson/music/library/artist.json) | A performer or group. Saving an artist implies no subscription. | [Radiohead](../examples/library/artist/3jzfcijpj2z2a.json) |
| [`uk.co.jedthompson.music.library.release`](../lexicons/uk/co/jedthompson/music/library/release.json) | An album, EP or single across editions. Its tracks remain separate choices. | [In Rainbows](../examples/library/release/3jzfcijpj2z2b.json) |
| [`uk.co.jedthompson.music.library.track`](../lexicons/uk/co/jedthompson/music/library/track.json) | A particular recording wherever it appears. Studio and live performances have distinct identities. | [Bohemian Rhapsody](../examples/library/track/3jzfcijpj2z2d.json) |

[`uk.co.jedthompson.music.library.defs`](../lexicons/uk/co/jedthompson/music/library/defs.json) defines two reusable types, `artistCredit` and `catalogueId`. They appear inside records and have no collection of their own.

### Address of a save

All three collections use a [TID record key](https://atproto.com/specs/record-key). The [AT URI](https://atproto.com/specs/at-uri-scheme) combines the listener's DID, collection and key. For example, this is the test listener's [public save of *North Pier*](https://scalycap.us-west.host.bsky.network/xrpc/com.atproto.repo.getRecord?repo=did%3Aplc%3Ajjo5byrotxycqwottwh2tlfd&collection=uk.co.jedthompson.music.library.track&rkey=3n525uouti32z).

```text
at://did:plc:jjo5byrotxycqwottwh2tlfd/uk.co.jedthompson.music.library.track/3n525uouti32z
```

Generate a fresh key for each new save. Keep it through retries and edits. A repository read returns the address (`uri`), the content identifier for that version (`cid`) and the record itself (`value`). The fields below belong in `value`.

## Fields

Every record includes its full `$type`. A dash means the Lexicon defines no such field on that record. [Lexicon string lengths](https://atproto.com/specs/lexicon) count UTF-8 bytes.

| Field | Artist | Release | Track | Type and limits |
| --- | --- | --- | --- | --- |
| `name` | Required | — | — | String, 1–4096 bytes |
| `title` | — | Required | Required | String, 1–4096 bytes |
| `artistCredits` | — | Optional | Optional | Ordered array of one or more [artist credits](#artist-credits) |
| `catalogueIds` | Optional | Optional | Optional | Array of 1–32 [catalogue IDs](#catalogue-ids) |
| `savedAt` | Optional | Optional | Optional | `datetime` string for the original save date |
| `durationMs` | — | — | Optional | Integer of at least 1 millisecond |
| `version` | — | — | Optional | String, 1–4096 bytes, such as “Live session” |
| `release` | — | — | Optional | One [release context](#release-context) object |

Use nonblank names, titles and version labels. A length check alone allows whitespace. [Player](../apps/player/library/library.ts) and [Music Library MCP](../mcp/src/saves.ts) skip saves with blank labels or impossible calendar dates. Omit optional fields when their values are unknown. Preserve unfamiliar fields when editing an existing save.

## Artist credits

[`uk.co.jedthompson.music.library.defs#artistCredit`](../lexicons/uk/co/jedthompson/music/library/defs.json) describes one credited performer in the library or artist catalogue. A credit creates no artist save.

| Field | Required | Type and meaning |
| --- | --- | --- |
| `name` | Yes | String, 1–4096 bytes. Keep the credited spelling. |
| `joinPhrase` | No | String, 0–4096 bytes. Append it verbatim after this name. |
| `catalogueIds` | No | 1–32 IDs for this artist. |

Between names, a missing `joinPhrase` adds a comma and a space. An empty string adds nothing. For example, `[{"name":"Queen","joinPhrase":" & "},{"name":"David Bowie"}]` renders as **Queen & David Bowie**.

## Release context

[`uk.co.jedthompson.music.library.track#releaseContext`](../lexicons/uk/co/jedthompson/music/library/track.json) describes the release the listener associates with a track. Changing it keeps the same track save. It creates no release save.

| Field | Required | Type and meaning |
| --- | --- | --- |
| `title` | Yes | String, 1–4096 bytes. The release title. |
| `catalogueIds` | No | 1–32 IDs for the release across editions. |

## Catalogue IDs

Each entry is a string of 5–1278 bytes. Artist saves, release saves, credits and release context all use [`uk.co.jedthompson.music.library.defs#catalogueId`](../lexicons/uk/co/jedthompson/music/library/defs.json). Use the form `domain:id`. [Player](../shared/identifiers.ts) and [MCP](../mcp/src/saves.ts) check the two parts separately.

- Split at the first colon. The lowercase domain can have up to 253 characters. The nonblank ID can have up to 1024 UTF-8 bytes. In `catalogue.example:Studio:AbC`, preserve `Studio:AbC` exactly.
- All entries in a list identify the same item. Order carries no preference. Avoid duplicates and preserve unfamiliar IDs.
- Match a save by collection and complete top-level ID. A nested ID identifies the credited artist or associated release. Matching display text alone cannot establish identity.

For `musicbrainz.org`, use the lowercase hyphenated UUID of the appropriate entity.

| Where the ID appears | MusicBrainz entity |
| --- | --- |
| Artist save or artist credit | Artist |
| Release save or a track's `release` | Release group |
| Track save | Recording |

Only a [track's top-level `catalogueIds`](../lexicons/uk/co/jedthompson/music/library/track.json) can also contain [recording AT URIs](#recording-addresses). Each entry can use either form. The same length and count limits apply. The artist keeps provider links on the recording.

## Examples

### A track with no known ID

The [*North Pier* example](../examples/library/track/3jzfcijpj2z2c.json) has enough information to display the save. A player cannot tell which performance the listener intended.

```json
{
  "$type": "uk.co.jedthompson.music.library.track",
  "title": "North Pier",
  "artistCredits": [{ "name": "The Tide Tables" }]
}
```

### A track with three different IDs

In this save of *Nude*, the top-level ID identifies the recording. The two nested IDs identify Radiohead and *In Rainbows*. An app reading this record alone should count one saved track.

```json
{
  "$type": "uk.co.jedthompson.music.library.track",
  "title": "Nude",
  "catalogueIds": ["musicbrainz.org:f3bea96c-5ebf-4d37-990d-14f1bc281459"],
  "artistCredits": [
    {
      "name": "Radiohead",
      "catalogueIds": ["musicbrainz.org:a74b1b7f-71a5-4011-9441-d0b5e4122711"]
    }
  ],
  "release": {
    "title": "In Rainbows",
    "catalogueIds": ["musicbrainz.org:6e335887-60ba-38f0-95af-fae7774336bf"]
  },
  "durationMs": 255386,
  "savedAt": "2026-12-20T23:08:38.408Z"
}
```

### A track saved from a catalogue

This [public save](https://scalycap.us-west.host.bsky.network/xrpc/com.atproto.repo.getRecord?repo=did%3Aplc%3Ajjo5byrotxycqwottwh2tlfd&collection=uk.co.jedthompson.music.library.track&rkey=3n5bzwqyjxs2v) of *Windowlicker* uses the same [recording](../examples/catalogue/recording/3n5byzkyd4k2i.json) address as the [release tracklist](../examples/catalogue/release/3n5byzkyd4l2i.json). The listener copies the display details. A separate save with only a MusicBrainz ID remains distinct even when the titles match.

```json
{
  "$type": "uk.co.jedthompson.music.library.track",
  "title": "Windowlicker",
  "artistCredits": [{ "name": "Aphex Twin" }],
  "release": { "title": "Windowlicker (005 test release)" },
  "catalogueIds": [
    "at://did:plc:ghxhnq7kuk2yazw23k3tnoau/uk.co.jedthompson.music.catalogue.recording/3n5byzkyd4k2i"
  ],
  "savedAt": "2026-12-22T21:51:19.171Z"
}
```

## Artist catalogue

One artist profile lives at `at://<publisher DID>/uk.co.jedthompson.music.catalogue.profile/self`. Its required `name` is a string of 1–4096 bytes. Player and Artist reject whitespace-only names. Recordings and releases each use a TID key. All three records include their full `$type`.

| Collection and `$type` | What the publisher maintains | Example |
| --- | --- | --- |
| [`uk.co.jedthompson.music.catalogue.profile`](../lexicons/uk/co/jedthompson/music/catalogue/profile.json) | Current artist name for this repository. | [The Tide Tables](../examples/catalogue/profile/self.json) |
| [`uk.co.jedthompson.music.catalogue.recording`](../lexicons/uk/co/jedthompson/music/catalogue/recording.json) | One recording with its current sources. | [North Pier](../examples/catalogue/recording/3n5c54naqvk2l.json) · [Windowlicker](../examples/catalogue/recording/3n5byzkyd4k2i.json) |
| [`uk.co.jedthompson.music.catalogue.release`](../lexicons/uk/co/jedthompson/music/catalogue/release.json) | One edition with its own running order. | [North Pier (Single)](../examples/catalogue/release/3n5c54naqvl2l.json) · [Windowlicker](../examples/catalogue/release/3n5byzkyd4l2i.json) |

| Field | Recording | Release | Type and limits |
| --- | --- | --- | --- |
| `title` | Required | Required | String, 1–4096 bytes |
| `artistCredits` | Optional | Optional | Full override, an ordered array of one or more [artist credits](#artist-credits) |
| `sources` | Required | — | Array of zero or more [`recording#source`](../lexicons/uk/co/jedthompson/music/catalogue/recording.json) objects. Each requires a `url` string in `uri` format. |
| `tracks` | — | Required | Ordered array of one or more [recording addresses](#recording-addresses). Each string uses `at-uri` format and takes up to 1278 bytes. |

### Where the credit comes from

When `artistCredits` is absent, use the artist profile in the record's own repository. The *North Pier* recording and single both omit it. A profile rename changes both credits on the next catalogue read. An explicit list replaces the entire default. An empty list is invalid. Resolve each recording and release separately so a guest on one track doesn't change the release credit.

Player copies the resolved recording credit into a new library track. An existing save keeps its original name through a rename or a profile outage. If Player cannot resolve an omitted recording credit, the listener can refresh the catalogue and try again. An explicit recording credit works even if the release artist is unavailable.

The Tide Tables published the *Windowlicker* test records with an explicit credit for Aphex Twin. An empty `sources` array means the publisher lists no source. Omitting `sources` makes the recording invalid. Each player decides which provider URLs it supports.

```json
{
  "$type": "uk.co.jedthompson.music.catalogue.recording",
  "title": "Windowlicker",
  "artistCredits": [{ "name": "Aphex Twin" }],
  "sources": [{ "url": "https://music.apple.com/gb/song/281953327" }]
}
```

### Recording addresses

Use the complete `at://<publisher DID>/uk.co.jedthompson.music.catalogue.recording/<TID>` in release tracklists and library tracks. Check the DID, collection and key in addition to the Lexicon's string constraints. Reject handles, queries, fragments and extra path segments. Compare the whole address exactly. Omitting the CID lets a player find new links after the publisher updates the recording.

Player and MCP read these addresses alongside domain-prefixed IDs. MCP returns the references unchanged. The [reader tests](../interop/fixtures.ts) cover three cases worth checking when exchanging saves.

- Both readers skip the entire save if a recording address is malformed, even alongside a valid ID.
- Player accepts `catalogue.123:x`. MCP skips a save containing this ID because its domain check rejects the numeric final label.
- Both readers recognise the trial collection `example.music.recording`. It lies outside these Lexicons. Player [blocks public creation, edits and removal](../apps/player/library/recordingWrites.test.ts) of saves containing a trial reference.

### Current app support

The [prototype apps](architecture.md) limit writes to the test publisher (`thetidetables.bsky.social`) and listener (`music-data-test.bsky.social`).

**Publishing.** [Artist](../apps/artist/publish.ts) creates a recording and a one-track release with fresh TIDs in one batch. Both use the profile credit. The release title defaults to the track title. Editing a recording's title or sources keeps its address, explicit credits and release intact. Removing the last link sets `sources` to `[]`. The editor accepts [direct Apple Music song and YouTube video links](../shared/providers.ts) and keeps existing unfamiliar links if left in place. The Lexicon permits other URI schemes and providers.

**Indexing.** [Catalogue](../apps/catalogue/events.ts) checks keys and schemas, rejects blank names and titles, validates explicit credits and requires every track to be a catalogue recording address. It stores the CID and value under each full AT URI. A deletion or invalid replacement removes the previous value from local reads. The [Catalogue API](../apps/catalogue/api.md) preserves track order, repeats and references to other publishers. A missing recording gives `recording: null`. A recording with no links has `sources: []`.

The standalone [Tap observer](../apps/catalogue/observe.ts) checks the test publisher’s record keys and schemas and prints release track addresses as supplied. It keeps no searchable copy.

The [runtime limits](../apps/catalogue/api.md#limits-per-request) apply independently of the record schemas. A valid release can exceed the budget for one HTTP response. Catalogue then returns 422 for the whole request. An [undecodable delivery](../apps/catalogue/api.md#operator-checks) stops ingestion and leaves the last committed index readable.

**Artist search.** The [index](../apps/catalogue/index.ts) lists publishers by their `self` profile. An explicit credit alone creates no search result. [Discovery](running-catalogue.md#discover-publishers) requires an active account event from Tap. [Configured mode](running-catalogue.md#track-one-publisher) follows the test publisher and accepts a profile without account data. Both hide profiles when Tap reports inactivity.

**Release visibility.** In current discovery indexes the [HTTP API](../apps/catalogue/api.md#requests) requires an active publisher for each release and independently for each recording. A profile is optional for a direct read. A hidden release gives 404. A hidden recording leaves its position and URI in the release with `recording: null`. Deactivation is reversible. Account deletion removes that publisher's indexed records. These rules govern Catalogue reads. Direct repository reads and listener saves are independent.

**Browsing.** In local development, [Player](../shared/catalogue.ts) reads the test publisher's singles directly by default, matching each recording by exact address. [Hosted Player](https://music.jedthompson.co.uk/) and [local Catalogue mode](running-catalogue.md#browse-in-player) use the [indexed browser](../apps/player/catalogue/CatalogueBrowser.tsx) to search profiles by name, distinguish publishers by DID and open a full tracklist by release AT URI.

**Saving.** In either catalogue view, the signed-in listener can save a track only when the test publisher owns both the edition and recording and the recording credit is available. Player [copies](../apps/player/catalogue/trackFromSingle.ts) the recording title, resolved recording credits and release title as displayed. Indexed details can lag behind an edit. Player [checks the listener's repository](../apps/player/library/publishSave.ts) for the exact recording AT URI before creating the track save and reads the collection back to verify it. Changing the associated release preserves the recording address in `catalogueIds`.

**Playback.** Player can display a saved track with no credit, release or recognised ID. [Listen](../apps/player/playback/Playback.tsx) uses the first top-level recording address for the test publisher. It reads the current recording directly from the publisher's repository, independently of Catalogue, the profile and the release. Apple Music uses the region and song ID from a direct HTTPS song URL on `music.apple.com`. YouTube can use publisher links, a MusicBrainz recording lookup or a listener-supplied link. Browser preferences use the save's AT URI and stay outside public records.
