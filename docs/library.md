# A listener's library

**Discussion draft.** Each record in the listener's public repository means “I keep this item in my library.” Anyone may retain copies, including dates, after deletion. The test collections use `uk.co.jedthompson.music.library`.

## What belongs in each collection?

| Collection | What a save means | Example |
| --- | --- | --- |
| [artist](../lexicons/uk/co/jedthompson/music/library/artist.json) | Keep a performer or group in my library, even if I haven't saved any of their music. No notifications implied. | [Radiohead](../examples/library/artist/3jzfcijpj2z2a.json) |
| [release](../lexicons/uk/co/jedthompson/music/library/release.json) | Keep an album, EP or single across editions. | [In Rainbows](../examples/library/release/3jzfcijpj2z2b.json) |
| [track](../lexicons/uk/co/jedthompson/music/library/track.json) | Keep a particular recording, wherever it appears. A live performance and a studio recording are distinct. | [Bohemian Rhapsody](../examples/library/track/3jzfcijpj2z2d.json) |

All three examples include a MusicBrainz reference. [North Pier](../examples/library/track/3jzfcijpj2z2c.json) shows how to save a track without a known catalogue ID.

Saving *In Rainbows* adds one release. A player can show its tracks and include Radiohead in a derived artist browser. Neither creates additional saves. Removing the album leaves explicit artist and track saves alone. Listening history must also survive removal.

## What stays stable?

The listener's DID, collection and [TID record key](https://atproto.com/specs/record-key) identify one save. Generate a fresh TID on creation, including for imports. Reuse it on retries. Never derive it from a catalogue ID or title. The key can reveal approximate creation time. Use optional `savedAt` for the listener's original save date and omit it when unknown.

An artist needs a nonblank name. Music needs a nonblank title and should include an artist credit when known. These display strings let a player show the library offline. A catalogue correction requires no automatic rewrite. Keep playback URLs, file paths and service accounts outside the library.

## Artist credits

Tracks and releases use the same optional `artistCredits` array. Keep the credited order and spelling. Each entry needs a nonblank `name` and may carry [catalogue references](../lexicons/uk/co/jedthompson/music/library/defs.json) for that artist. References on the parent identify the track or release. Crediting an artist creates no separate artist save.

For example, a collaboration with a featured artist could look like this.

```json
{
  "artistCredits": [
    { "name": "North Pier Trio", "joinPhrase": " & " },
    { "name": "The Tide Tables", "joinPhrase": " feat. " },
    { "name": "Kai", "references": [{ "catalogue": "catalogue.example", "id": "artist-42" }] }
  ]
}
```

Render **North Pier Trio & The Tide Tables feat. Kai** by appending each `joinPhrase` verbatim after its name, including any spaces. Between names, a missing phrase defaults to a comma and a space. An explicit empty string adds nothing. Joining text is for display and makes no formal claim about roles.

Omit the array when the credit is unknown. Names can stand alone when artist IDs are unavailable. A single act called “A & B” can have one credit. Splitting free text on punctuation could invent artists, so leave uncertain identities unlinked.

## MusicBrainz mapping

The library names describe what a listener keeps. Use the following MusicBrainz entities when adding references.

| Library collection | MusicBrainz entity | What the ID identifies |
| --- | --- | --- |
| Artist | Artist | An individual or group. |
| Release | Release group | An album, EP or single across editions. A MusicBrainz release ID identifies a specific edition. |
| Track | Recording | A particular recording across releases. A MusicBrainz track ID identifies an appearance on a particular release. |

## Changing catalogues

Start with [the album example](../examples/library/release/3jzfcijpj2z2b.json). Suppose a second catalogue identifies the same album across editions. After confirming the match, update just the following field in the existing record. The second catalogue is fictional.

```json
{
  "references": [
    { "catalogue": "musicbrainz.org", "id": "6e335887-60ba-38f0-95af-fae7774336bf" },
    { "catalogue": "catalogue.example", "id": "album-482" }
  ]
}
```

A player that understands only the second catalogue can now resolve the album. The AT URI and save date stay the same. The record's content hash changes. If a match proves wrong, remove that reference. If none remain, omit `references`. A temporary lookup failure alone changes nothing.

Rules for [catalogue references](../lexicons/uk/co/jedthompson/music/library/defs.json) that writers enforce beyond Lexicon validation:

- Use a stable lowercase domain as the catalogue label. Treat it as an identifier, never as an instruction to fetch a URL. Preserve unfamiliar labels and opaque, nonblank IDs. Order has no meaning. Avoid duplicate pairs.
- For `musicbrainz.org`, use the lowercase hyphenated UUID of the corresponding entity in the mapping above.
- All references must identify the same item at the collection's level of detail. A catalogue with only edition IDs cannot directly identify a release across editions. Leave uncertain matches out. Moving between catalogues still requires matching data or listener input.

## How clients work together

1. **Browse.** Page through `com.atproto.repo.listRecords` for each relevant collection. Index each (collection, catalogue, id) to a set of record keys for this listener.
2. **Save.** Check that index for a known match before calling `createRecord`. Keep the existing save date on a repeat save. On a retry collision, read the record and verify it matches the intended write.
3. **Handle duplicates.** Concurrent saves and independent imports can produce different keys for the same music. A player can group exact reference matches for display. Keep the underlying records until the listener chooses to merge them. Never assume matching titles and credits establish identity.
4. **Edit.** Read the current record, preserve unknown fields and references, and use `putRecord` with its CID as `swapRecord`. On conflict, reread before applying changes.
5. **Unsave.** Delete only the selected record with `deleteRecord` and its observed CID as `swapRecord`. Saving again later creates a new entry.

Specific editions, favourites, follows and listening events are outside this draft.
