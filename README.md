# Decentralised Music Data

You should be able to cancel your last streaming subscription and still have a music library.

Imagine saving an album in a discovery app and opening a different player months later. The album is already in your library. The player can look for it on a streaming service or among your local files. Even if it can't find a playable copy, the album stays saved.

[Run the apps](#run-player-and-artist) · [Architecture diagrams](docs/architecture.md) · [Lexicon reference](docs/lexicons.md) · [All documentation](docs/README.md)

## Run Player and Artist

Use Node.js 26 LTS and npm 12 from the repository root. Install once, then start both apps.

```sh
npm ci
npm run dev
```

| App | Test account | What you can do |
| --- | --- | --- |
| [Player](http://127.0.0.1:5174/) · `npm run dev:player` | `music-data-test.bsky.social` | Open the public library and listen without signing in. Sign in to add and remove tracks, releases and artists, or change a saved track’s release. |
| [Artist](http://127.0.0.1:5180/) · `npm run dev:artist` | `thetidetables.bsky.social` | Read the artist profile and published tracks. Sign in to change the public name, publish a single, edit a recording title or update its streaming links. |

You can also open [Artist](https://artist.jedthompson.co.uk/) and [Player](https://music.jedthompson.co.uk/) online. Player still uses the direct singles browser on GitHub Pages. Try the [public Catalogue search](https://catalogue.jedthompson.co.uk/artists?q=tide) separately.

The individual commands run one app at a time. Use the exact loopback addresses above for local sign-in. The two apps have separate sessions and check the signed-in DID. **Saves, dates, catalogue changes and removals are public immediately.** Anyone can keep copies. Signing in publishes nothing.

### Listen without signing in

1. In Player, choose **Open public library**. Use **Listen** beside *Windowlicker* marked **Recording AT URI**. Press Play in Apple Music. **Publisher recording** and **Listener save** show how the save leads to the current link.
2. Choose the separate **6:06** *Windowlicker* entry. Player checks MusicBrainz for YouTube links. Try another match, search YouTube or paste a video link. **Prefer this video** remembers your choice in this browser for that save. **Clear preference** returns to the available matches.
3. Compare the two *North Pier* saves. One has no known recording ID. The other still displays the saved title even though the publisher now calls the recording *Loud Bark*. Expand **Publisher recording** to see its current title and links.

### Discover an artist through Catalogue

By default, Player reads singles directly from The Tide Tables’ repository. To search for publishers by name, [run Catalogue locally](docs/running-catalogue.md) and open [Player with Catalogue](http://127.0.0.1:5174/?catalogue). If signed out, choose **Open public library**. Search **Artist catalogue** for **tide**, choose **The Tide Tables** and open *North Pier (Single)*. You can [repeat the lookup over HTTP](docs/catalogue-api.md#follow-a-release) without either frontend.

If you started Tap, [stop the live feed](docs/running-catalogue.md#stop-the-live-feed) after testing to save bandwidth. You can [serve the saved index](docs/running-catalogue.md#serve-a-snapshot) to keep browsing.

### Publish a single and save it

1. In Artist, sign in as the publisher. Open **Publish a new single**. Enter a track title and optionally a different release title. Add one direct Apple Music song or YouTube video link per line, or leave the links blank. **Publish single** creates the recording and release together and reads them back.
2. In [Player](http://127.0.0.1:5174/), sign in as the listener. Open **Artist catalogue** and choose **Refresh catalogue** if it was already open. If you’re [using the live index](docs/running-catalogue.md#browse-in-player), reopen [Player with Catalogue](http://127.0.0.1:5174/?catalogue) after sign-in, search for the artist and open the new release once it appears. **Add to library** creates a public track save. Choose **Listen** on the new row.
3. Expand the track in Artist, edit its links and choose **Update recording**. Choose **Listen** again in Player. The same save follows the current recording. Editing its title leaves the release title and existing saves intact. Updating the profile changes default catalogue credits. Explicit credits such as Aphex Twin stay in place.

### Search MusicBrainz and manage saves

Open **Find a track, release or artist** while signed in. Search uses local samples by default. Try Radiohead or Queen. For direct MusicBrainz searches run `npm run dev:live`. To capture successful searches in `.musicbrainz/` for local use run `npm run dev:record`. Production searches and YouTube discovery contact MusicBrainz directly. If it's busy, wait for the cooldown and retry.

Choose another release on a matching track search result to change its association. Expand any save in the library to inspect its address and record or remove it. Each artist, release and track save is independent.

## How the parts fit together

When you save a track from an artist’s catalogue, Player copies the title and credits and keeps a reference to the publisher’s recording. [Follow a save through the apps](docs/architecture.md) to see how Player finds a new streaming link even when Catalogue is offline.

The [Music Library MCP server](mcp/README.md) reads the same public saves independently. From the repository root, run `npm --prefix mcp ci`, `npm --prefix mcp run check` and then `npm --prefix mcp run demo`. Neither frontend needs to be running.

The [documentation index](docs/README.md) links to the record and API references. [Working notes](docs/working/README.md) collect design drafts, decisions and experiment results.

## Keep changes readable

- Keep tests and fixtures beside the feature they exercise. In Player, use [library](apps/player/library/) for saves, [reader](apps/player/reader/) for repository reads, [session](apps/player/session/) for listener permissions, [search](apps/player/search/) for MusicBrainz, [catalogue](apps/player/catalogue/) for artist releases and [playback](apps/player/playback/) for listening. Wire these together in [App.tsx](apps/player/App.tsx).
- Keep Artist's [forms](apps/artist/TrackForm.tsx) separate from [publication and verification](apps/artist/publish.ts). Put code used by both apps in [shared](shared/). Keep each app’s write permissions and operations in that app.
- Give each function one job. Prefer `const`, leave inputs unchanged and keep mutable state local.
- Use `npm run complexity` to review functions scoring above 10. CI allows up to 12. Extract a step when its name makes the caller easier to read.

Run `npm run check` to format-check, lint, type-check, run offline tests and build both frontends. GitHub Pages uses the default `apps/player/dist/`. Artist builds to `apps/artist/dist/`. Both builds include their own OAuth metadata. The [cluster images](hosting/README.md#browser-images) use a separate Player build with Catalogue enabled.

Run `npm --prefix mcp run check` and `npm --prefix demos/north-pier run check` separately. The local demo tests need loopback access. Run `npm run compare:004c` to compare the two current library readers.
