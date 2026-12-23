# An artist's catalogue

**Design draft for [004A](work-packages/004a-artist-catalogue.md).** The Tide Tables can change distributors by updating one recording. Their album, single and a listener's library can all refer to that recording by the same address. The band and the records below are fictional. Field names and collections are illustrative.

## Who publishes the catalogue?

Each independently managed artist identity uses one ATProto account. Its DID identifies the artist. A solo artist can use their existing account. The Tide Tables use the band's own account, so a change of line-up can leave the catalogue and its address intact.

For illustration, the repository at `did:web:tidetables.example` contains one artist profile. The repository supplies the DID. The profile supplies the name.

The [005 implementation](../lexicons.md#where-the-credit-comes-from) uses that name by default. A recording or release can supply its own complete credit instead. The following examples illustrate the original design, including proposed DID links in credits.

```json
{
  "name": "The Tide Tables"
}
```

## Who performed on The Crossing?

Kai sings on *The Crossing*, track 4 on both editions of *Low Water*. The band publishes the recording in the same repository as its profile. Kai has an entry in a separate catalogue and no ATProto account.

```json
{
  "title": "The Crossing",
  "artistCredits": [
    {
      "name": "The Tide Tables",
      "did": "did:web:tidetables.example",
      "joinPhrase": " feat. "
    },
    {
      "name": "Kai",
      "catalogueIds": ["catalogue.example:artist-42"]
    }
  ]
}
```

A player can display **The Tide Tables feat. Kai** from the credit alone. The example borrows the [library's credit order and joining text](library.md#artist-credits). The text “feat.” doesn't tell the player what Kai sang or played.

A name is enough to credit a guest. A DID links to the guest's own account and catalogue IDs link to entries in other catalogues. Either link can stand alone. If Kai later opens an account, the band could keep the catalogue link and update just the guest credit.

```json
{
  "name": "Kai",
  "did": "did:web:kai.example",
  "catalogueIds": ["catalogue.example:artist-42"]
}
```

Both versions of the credit are statements by The Tide Tables. Linking Kai's DID neither establishes Kai's endorsement nor adds *The Crossing* to Kai's own catalogue. An application can still show the collaboration under *Appears on* and identify the band as the source.

## What am I saving?

A recording identifies the version of the music a listener chooses. Two releases can share a recording. If the artist wants listeners to hear a different master on one release, that release points to a separate recording.

Imagine a listener saves the studio recording of *North Pier* (A) from *Low Water*. A player can show the single's first track as already saved and still offer to save the 2030 remaster (B) separately. If only B remains available, the listener still has A in their library. Playing B would be a different choice.

The band can correct a title, fix a small glitch, supply a different encoding or move A to another distributor while keeping it as A. A change to the file alone doesn't tell a player whether the band meant to offer a distinct version.

## Each edition has its own running order

A release is one edition of an album, EP or single. The artist lists the recordings in order for each release. Applications can group editions for browsing. The artist doesn't need to publish an album group.

The Tide Tables publish three releases. Each row represents one recording. The numbers give its position on each release. The letters are short record keys for this example.

| Key | Recording | *Low Water* | *North Pier* single | *Low Water (Anniversary Edition)* |
| --- | --- | ---: | ---: | ---: |
| C | First Ferry | 1 | — | 1 |
| D | Salt on the Windows | 2 | — | 2 |
| A | North Pier | 3 | 1 | — |
| B | North Pier (2030 Remaster) | — | — | 3 |
| E | The Crossing | 4 | — | 4 |
| F | The Long Way Home | 5 | — | 5 |
| G | Low Water | 6 | — | 6 |
| H | A Light in the Kitchen | 7 | — | 7 |
| I | Shipping Forecast | 8 | — | 8 |
| J | Half a Mile Out | 9 | — | 9 |
| K | Last Ferry | 10 | — | 10 |
| L | North Pier (Acoustic) | — | — | 11 |
| M | North Pier (Live at the Harbour) | — | — | 12 |

The anniversary edition reuses nine recordings, replaces track 3 and adds two previously unreleased performances. A player can reconstruct its twelve tracks without first finding the original album. The band establishes which recordings are shared by referring to them in both lists. Matching titles alone wouldn't establish that.

The [listener's release save](library.md#what-belongs-in-each-collection) covers an album across editions. A save of *Low Water* alone can't tell a player whether the listener wants the ten-track or twelve-track running order. Neither edition's identifier would stand for the whole album in that save.

### How releases follow a recording

Each position points to the recording's [AT URI](https://atproto.com/specs/at-uri-scheme) using the artist's DID. The album and single both point to `at://did:web:tidetables.example/example.music.recording/A`. When the band edits A, both releases pick up the change without a tracklist edit. The anniversary edition points to B instead.

The references carry no record CID. They tell a player where to find the current record. They can't establish what audio a listener heard on release day. If A disappears, that position remains unresolved even if B is available.

<details>
<summary>Compare the three release tracklists as JSON</summary>

These excerpts show just the title and ordered references. The collection name and keys are illustrative.

```json
[
  {
    "title": "Low Water",
    "tracks": [
      "at://did:web:tidetables.example/example.music.recording/C",
      "at://did:web:tidetables.example/example.music.recording/D",
      "at://did:web:tidetables.example/example.music.recording/A",
      "at://did:web:tidetables.example/example.music.recording/E",
      "at://did:web:tidetables.example/example.music.recording/F",
      "at://did:web:tidetables.example/example.music.recording/G",
      "at://did:web:tidetables.example/example.music.recording/H",
      "at://did:web:tidetables.example/example.music.recording/I",
      "at://did:web:tidetables.example/example.music.recording/J",
      "at://did:web:tidetables.example/example.music.recording/K"
    ]
  },
  {
    "title": "North Pier",
    "tracks": [
      "at://did:web:tidetables.example/example.music.recording/A"
    ]
  },
  {
    "title": "Low Water (Anniversary Edition)",
    "tracks": [
      "at://did:web:tidetables.example/example.music.recording/C",
      "at://did:web:tidetables.example/example.music.recording/D",
      "at://did:web:tidetables.example/example.music.recording/B",
      "at://did:web:tidetables.example/example.music.recording/E",
      "at://did:web:tidetables.example/example.music.recording/F",
      "at://did:web:tidetables.example/example.music.recording/G",
      "at://did:web:tidetables.example/example.music.recording/H",
      "at://did:web:tidetables.example/example.music.recording/I",
      "at://did:web:tidetables.example/example.music.recording/J",
      "at://did:web:tidetables.example/example.music.recording/K",
      "at://did:web:tidetables.example/example.music.recording/L",
      "at://did:web:tidetables.example/example.music.recording/M"
    ]
  }
]
```

</details>

## Where can I hear North Pier?

The artist lists the current sources on the recording. Once a player has found the studio recording (A), one read gives it the band's description and the references it can try. The album and single share that list because they both use A.

A source identifies this particular recording at a provider. The artist supplies a reference that another player can use later, without repeating a title search or sharing the first listener's session. Each client decides what it can do with the reference. The list expresses no preference between providers.

The Tide Tables initially offer a direct file and a track on a conventional streaming service. This is the record at `at://did:web:tidetables.example/example.music.recording/A`. The addresses and field names are illustrative.

```json
{
  "title": "North Pier",
  "durationMs": 214000,
  "artistCredits": [
    { "name": "The Tide Tables", "did": "did:web:tidetables.example" }
  ],
  "sources": [
    { "url": "https://music.tidetables.example/north-pier.flac" },
    { "provider": "stream.example", "trackId": "12345" }
  ]
}
```

### What makes a useful reference?

| What the band supplies | What a player can do |
| --- | --- |
| A lasting HTTPS link to the file above | Request the file. If the host redirects to a temporary address, keep using the original link for future requests. |
| A link to a shop's page for this version of *North Pier* | Offer to open the page. The same page might support listening, buying or both. A link to the anniversary edition alone would leave three versions of *North Pier* to choose from. |
| `stream.example` and track ID `12345` | A client that understands the service can look up the track. The number alone is ambiguous across services. |
| A distributor's AT URI, as in the example below | Look up the distributor's record. The client needs to understand that record to find audio. |

An unfamiliar HTTPS link alone doesn't tell a player whether it leads to audio or a shop page. The player can offer **Open link** until it knows more. In [003's playback check](work-packages/003-public-trace.md#play-run-from-the-artists-host), the host redirected the player to a URL signed for only 60 seconds. A catalogue reference needs to outlast that session.

If a player can't use a source, it can try another. A listener's purchase evidence might help it choose. The provider decides whether to serve the audio now.

### A year later

The band edits only `sources` on A. Imagine the listener has already confirmed that A is the recording they saved.

| Change | New value of `sources` | What the player can tell the listener |
| --- | --- | --- |
| The band stops hosting the file. | `[{"provider":"stream.example","trackId":"12345"}]` | The band still lists the streaming service. |
| The distribution agreement ends. | `[]` | The band currently lists no source. The recording stays saved. |
| A new distributor publishes an ATProto record. The band links to it. | `[{"atUri":"at://did:web:host.example/example.host.audio/3jzfcijpj2z2a"}]` | A player that understands the distributor's record can look there for audio. |

The band's AT URI for A stays the same. Only the source list points to the new distributor. A player that remembers A can find the replacement after the old service closes, provided the band keeps control of its address and maintains the mapping.

Editing the list changes the CID of the band's record even if both distributors serve identical audio. Conversely, a provider could replace or withdraw a file at the same URL while the band's record CID stays unchanged. [The 003 album comparison](work-packages/003-public-trace.md#can-a-new-app-find-the-album) illustrates the limits of checking record versions.

An empty list describes what the artist declares. A listener may still have a local copy. If a player finds another candidate through a search, it can label it as the player's match. If the player couldn't read the band's record, current availability is unknown.

## How a listener can save North Pier directly

Imagine The Tide Tables have just released *North Pier*. Nobody has added it to MusicBrainz yet. A listener chooses track 3 on *Low Water*. The album already tells the player which recording the listener chose. The listener should be able to keep that reference in their library.

| What a second player needs | In this example |
| --- | --- |
| The listener's own save | A distinct address in the listener's repository, with *North Pier* and The Tide Tables for offline display. |
| The recording the listener chose | `at://did:web:tidetables.example/example.music.recording/A`, the same address the single uses. |
| Where to try listening today | Read A's current `sources`. The distributor can change without the listener editing their save. |

When A lists no sources, the player can still show the save. If the band's repository is unreachable, the player can show the saved title and credit and try again later. Neither situation gives the player a reason to switch to the remaster B.

### What about the existing save?

The [original example](../../examples/library/track/3jzfcijpj2z2c.json) starts with just a title and artist credit. Even an exact text match with A leaves the listener's intent uncertain. A player would need confirmation or other evidence before treating it as a save of A. A match confirmed only in one app stays unknown to a second app reading the unmodified save.

### One list of recording identifiers

For a future library experiment, we agreed to try the band's recording AT URI directly in the track's `catalogueIds`. After the listener confirms A, the relevant fields would look like this.

```json
{
  "title": "North Pier",
  "artistCredits": [{ "name": "The Tide Tables" }],
  "catalogueIds": [
    "at://did:web:tidetables.example/example.music.recording/A"
  ]
}
```

The same list can include a conventional catalogue ID when it identifies exactly A. Order carries no preference. A player can recognise the artist's recording address wherever it appears and consult it for current sources. The distributor's AT URI belongs in the band's source list.

**Status.** The [original readers](work-packages/004a-artist-catalogue.md#listener-reference-check) skipped this save, even alongside a valid MusicBrainz ID. [004C](work-packages/004c-reader-interoperability.md#what-survived) added read support for the example recording collection. The [Lexicon reference](../lexicons.md#current-app-support) distinguishes that trial from the current public library format.

## Matching across catalogues

MusicBrainz links *Where Is My Mind?* on the [original UK vinyl](https://musicbrainz.org/release/98dec9e6-ba4f-4956-92d9-f9dc204663ac) and the [2007 digital remaster](https://musicbrainz.org/release/f4b8b745-995f-4fe7-aed9-ee4ed0146e31) of *Surfer Rosa* to [one recording](https://musicbrainz.org/recording/d201070b-ff15-49ce-877b-f91032617faf). Its [guidelines](https://musicbrainz.org/doc/Style/Recording#Recordings_with_different_mastering) treat mastering differences as part of the release.

If A and B shared a MusicBrainz recording ID, a save with just that ID couldn't tell a player which master the listener chose. The [library draft](library.md#catalogue-ids) expects each ID to identify the saved item at the same level of detail. The [manager's membership check](../../apps/player/library/membership.ts) would find the same save for both.
