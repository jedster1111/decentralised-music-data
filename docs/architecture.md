# How the music apps fit together

The demo uses two AT Protocol repositories. The Tide Tables use the **Artist app** to publish their catalogue in the band’s repository. The listener uses the **Player app** to save tracks in their own repository. Each repository holds public records on a Personal Data Server (PDS).

**Publisher** means the account that posted a catalogue record. The **credited artist** is the performer named on it. For *North Pier*, The Tide Tables fill both roles. For the *Windowlicker* test release, the same band account credits Aphex Twin.

## Who reads and writes each repository?

```mermaid
flowchart LR
    accTitle: Direct connections from the music apps
    accDescr: The Tide Tables publish to their own repository through the Artist app. Player reads the band's catalogue, manages the listener's library, queries MusicBrainz and embeds streaming players. The MCP server reads the listener's library independently.
    Artist[Artist app] -->|Publish and verify| Band["The Tide Tables’ repository"]
    Player[Player app] -->|Read singles and recordings| Band
    Player -->|Search and find video links| MB[MusicBrainz]
    Player -->|Embed playback| Media[Apple Music or YouTube]
    Player -->|Read, write and verify saves| Lib["Listener’s repository"]
    MCP[Music Library MCP server] -->|Read saves| Lib
```

[Artist](../apps/artist/) and [Player](../apps/player/) share [code for reading catalogues](../shared/catalogue.ts) and [finding each account's PDS](../shared/identity.ts). Public reads work signed out. Each browser app has its own OAuth session and checks the account's decentralised identifier (DID) and permissions before writing.

- **Artist** manages the profile, recordings and singles of `thetidetables.bsky.social`. To [publish a single](../apps/artist/publish.ts), it creates a recording and a one-track release in one batch, then reads both back from the band’s PDS.
- **Player** manages the public library of `music-data-test.bsky.social`. [Artist, release and track saves](lexicons.md#record-types) are independent. Saving a track adds just one record, even if it names an artist and a release.
- **[Music Library MCP server](../mcp/README.md)** gives agents a read-only `get_library(handle)` tool. Its [independent reader](../mcp/src/library.ts) loads all three collections from the listener's PDS. It returns saves and addresses without following catalogue references or needing either browser app.

## What happens when you save a track?

1. **Browse.** [Hosted Player](hosting.md) searches Catalogue. Local Player reads singles directly from the band’s repository by default. In either case, the [*Windowlicker* release](../examples/catalogue/release/3n5byzkyd4l2i.json) lists the [recording](../examples/catalogue/recording/3n5byzkyd4k2i.json) by its address, called an AT URI.
2. **Add to library.** Player [copies the title, recording credits and release title](../apps/player/catalogue/trackFromSingle.ts) into a [track save](lexicons.md#a-track-saved-from-a-catalogue) with its own address and date. The save points back to the recording through its AT URI in `catalogueIds`. Player [checks the listener's track collection](../apps/player/library/publishSave.ts) for that exact recording address before creating the save and reads the collection again to verify the write.
3. **Listen.** Player [follows the recording address](../apps/player/playback/Playback.tsx) directly to the band’s PDS for current links. This lookup currently supports only The Tide Tables’ account. Player can find the Apple Music link without looking up the profile or release. A title edit leaves the saved title intact. If the recording disappears, the library still shows the saved details.

Apple Music and YouTube provide embedded playback and decide what's playable. Listeners can paste a YouTube link. **Prefer this video** stores the choice [in this browser](../apps/player/playback/videos.ts) under the listener's save address. A preferred video takes precedence over the publisher’s suggested video until you clear the preference.

### MusicBrainz search

Player [searches MusicBrainz](../apps/player/search/searchCatalogue.ts) for artists, releases and tracks. Development uses local samples by default. From the repository root, start Player with `npm run dev:live` for direct searches or `npm run dev:record` to save successful responses in `.musicbrainz/`. For tracks with a MusicBrainz recording ID, Player can [look up YouTube links](../apps/player/playback/discovery.ts) directly on MusicBrainz even in development.

## Optional artist search with Catalogue

```mermaid
flowchart LR
    accTitle: Local Catalogue index and read API
    accDescr: Tap gathers public publisher records and updates from the AT Protocol network. Catalogue indexes those events in SQLite and answers read-only requests from Player and other HTTP clients.
    Network[AT Protocol network] -->|Catalogue records| Tap
    Tap -->|Events| Catalogue
    Clients[Player or other clients] -->|HTTP GET| Catalogue
    Catalogue -->|Index and query| DB[(SQLite)]
```

[Tap](../compose.yaml) collects existing public records from publisher repositories and follows changes on the AT Protocol network. It tracks the test publisher or [discovers repositories by music profile](../compose.discovery.yaml). Publishers can use any app that writes the [catalogue records](lexicons.md#artist-catalogue).

[Catalogue](../apps/catalogue/) validates incoming profiles, releases and recordings and stores them in a local SQLite index. Its [read-only HTTP API](../apps/catalogue/api.md) can serve that copy with Tap stopped. It needs no listener credentials.

The [cluster build](running-catalogue.md#browse-in-player) enables publisher search and ordered release tracklists through the public Catalogue. In development, use `?catalogue` or `VITE_CATALOGUE_URL` to enable the same view. Signed-in listeners can save tracks here only when the test publisher owns both the release and recording and the recording credit is available.

**The index can lag.** Player copies the details shown in the indexed result. It verifies the save against the listener's PDS. Choosing **Listen** still fetches the current recording from the publisher's PDS, even when Catalogue is down.
