# Music Lexicon reference

The [current Lexicons](../lexicons/uk/co/jedthompson/music/library/) describe a listener's public library. Each record is one explicit save. The [artist catalogue](#artist-catalogue-proposal) is still a proposal.

[Record types](#record-types) · [Fields](#fields) · [Artist credits](#artist-credits) · [Release context](#release-context) · [Catalogue IDs](#catalogue-ids) · [Examples](#examples)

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

The [library draft](library.md) also asks writers to use nonblank names, titles and version labels. A length check alone allows whitespace. Omit optional fields when their values are unknown. Preserve unfamiliar fields when editing an existing save.

## Artist credits

[`uk.co.jedthompson.music.library.defs#artistCredit`](../lexicons/uk/co/jedthompson/music/library/defs.json) describes one credited performer on a release or track. A credit creates no artist save.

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

[`uk.co.jedthompson.music.library.defs#catalogueId`](../lexicons/uk/co/jedthompson/music/library/defs.json) is a string of 5–1278 bytes. The [library rules](library.md#catalogue-ids) give it the form `domain:id`.

- Split at the first colon. The lowercase domain can have up to 253 characters. The nonblank ID can have up to 1024 UTF-8 bytes. In `catalogue.example:Studio:AbC`, preserve `Studio:AbC` exactly.
- All entries in a list identify the same item. Order carries no preference. Avoid duplicates and preserve unfamiliar IDs.
- Match a save by collection and complete top-level ID. A nested ID identifies the credited artist or associated release. Matching display text alone cannot establish identity.

For `musicbrainz.org`, use the lowercase hyphenated UUID of the appropriate entity.

| Where the ID appears | MusicBrainz entity |
| --- | --- |
| Artist save or artist credit | Artist |
| Release save or a track's `release` | Release group |
| Track save | Recording |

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

## Artist catalogue proposal

The [artist catalogue draft](artist-catalogue.md) describes two more record types. Neither has a Lexicon in this repository yet.

| Proposed record | Owner | What it would contain |
| --- | --- | --- |
| Recording | Artist | Title, credits and a list of current sources. Each `sources` entry in the [005 proposal](work-packages/005-public-records.md#what-each-record-carries) has a `url` pointing to the song at a streaming service. |
| Release | Artist | One specific edition with an ordered list of recording AT URIs. |

The listener's track would carry the artist's recording AT URI in its top-level `catalogueIds`. The player would read the current link from the recording and decide how to play it. The first proposed source is an Apple Music song link.

**Current client behaviour.** The [reader trial](work-packages/004c-reader-interoperability.md#what-survived) recognises DID-based recording URIs in the illustrative `example.music.recording` collection. The public manager [blocks writes](../src/library/recordingWrites.test.ts) of those references. The collection names and shared format for public use remain open.
