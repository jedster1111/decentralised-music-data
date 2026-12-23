# Decentralised Music Data

You should be able to cancel your last streaming subscription and still have a music library.

Imagine saving an album in a discovery app and opening a different player months later. The album is already in your library. The player can look for it on a streaming service or among your local files. Even if it can't find a playable copy, the album stays saved.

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

The individual commands run one app at a time. Use the exact loopback addresses above for sign-in. The two apps have separate sessions and check the signed-in DID. **Saves, dates, catalogue changes and removals are public immediately.** Anyone can keep copies. Signing in publishes nothing.

### Listen without signing in

1. In Player, choose **Open public library**. Use **Listen** beside *Windowlicker* marked **Recording AT URI**. Press Play in Apple Music. **Publisher recording** and **Listener save** show how the save leads to the current link.
2. Choose the separate **6:06** *Windowlicker* entry. Player checks MusicBrainz for YouTube links. Try another match, search YouTube or paste a video link. **Prefer this video** remembers your choice in this browser for that save. **Clear preference** returns to the available matches.
3. Compare the two *North Pier* saves. One has no known recording ID. The other still displays the saved title even though the publisher now calls the recording *Loud Bark*. Expand **Publisher recording** to see its current title and links.

### Discover an artist through Catalogue

Catalogue is an optional local service. To build a fresh index, use Docker Desktop with Linux containers and run these commands in a second terminal. Use a new project name and SQLite filename together for each fresh start.

```sh
docker compose -p music-demo -f compose.yaml -f compose.discovery.yaml up --wait
npm run catalogue -- discover .catalogue/demo.sqlite
```

In [Player with Catalogue](http://127.0.0.1:5174/?catalogue), open the public library if signed out. Search **Artist catalogue** for **tide**, choose **The Tide Tables** and open **North Pier (Single)**. You can [repeat the lookup over HTTP](docs/catalogue-api.md) without either frontend. An artist may appear before all their tracks arrive.

**Stop the live feed after testing.** Tap received about 3.9 MB/s in [one local sample](docs/work-packages/007a-observe-tap.md#live-checks--23-december-2026). Stop Catalogue with Ctrl+C and run the following command to stop Tap and keep its volume.

```sh
docker compose -p music-demo -f compose.yaml -f compose.discovery.yaml down
```

Run `npm run catalogue -- serve .catalogue/demo.sqlite` to browse that copy with Tap off. Repeat the two startup commands to follow new changes. A change made while Tap was stopped can be missing. [Rebuild with a fresh pair](docs/work-packages/007d-discover-publishers.md#try-it-locally) to check the current records.

The [ordinary Player URL](http://127.0.0.1:5174/) keeps the direct singles browser by default. The `?catalogue` flag selects `http://127.0.0.1:8787` in development. To use another service, set `VITE_CATALOGUE_URL` before starting Player. See the [Player demo](docs/work-packages/007e-player-catalogue.md#try-it-locally) for the two-account walkthrough.

### Publish a single and save it

1. In Artist, sign in as the publisher. Open **Publish a new single**. Enter a track title and optionally a different release title. Add one direct Apple Music song or YouTube video link per line, or leave the links blank. **Publish single** creates the recording and release together and reads them back.
2. In Player, sign in as the listener. Open **Artist catalogue** and choose **Refresh catalogue** if it was already open. For the [indexed demo](http://127.0.0.1:5174/?catalogue), reopen that link after sign-in, search for the artist and open the new release once it appears. **Add to library** creates a public track save. Choose **Listen** on the new row.
3. Expand the track in Artist, edit its links and choose **Update recording**. Choose **Listen** again in Player. The same save follows the current recording. Editing its title leaves the release title and existing saves intact. Updating the profile changes default catalogue credits. Explicit credits such as Aphex Twin stay in place.

### Search MusicBrainz and manage saves

Open **Find a track, release or artist** while signed in. Search uses local samples by default. Try Radiohead or Queen. For direct MusicBrainz searches run `npm run dev:live`. To capture successful searches in `.musicbrainz/` for local use run `npm run dev:record`. Production searches and YouTube discovery contact MusicBrainz directly. If it's busy, wait for the cooldown and retry.

Choose another release on a matching track search result to change its association. Expand any save in the library to inspect its address and record or remove it. Each artist, release and track save is independent.

## How the parts fit together

- [Catalogue](apps/catalogue/) indexes public profiles, recordings and releases from Tap. It serves a [read-only HTTP API](docs/catalogue-api.md) on loopback. It has no listener credentials. The index can lag, so Player still checks the repositories directly when writing a save or looking up a recording to play.
- [Player](apps/player/) owns library reads and writes, catalogue browsing, MusicBrainz search and playback. [Artist](apps/artist/) owns profile and catalogue writes. Both use [shared](shared/) code for public catalogue reads, identity, OAuth mechanics, provider URLs and generated Lexicon bindings.
- The listener saves display details and a recording identifier. The publisher can change a link without changing that identifier. The [Lexicon reference](docs/lexicons.md) describes the [schemas](lexicons/) and [examples](examples/). See the [library draft](docs/library.md) and [artist catalogue draft](docs/artist-catalogue.md) for design questions.
- The independent [Music Library MCP server](mcp/README.md) reconstructs the listener's public saves without either app. Run `npm --prefix mcp ci` once, then `npm --prefix mcp run demo`. It returns the explicit saves and their addresses without signing in.
- [Interop tests](interop/) exercise the two apps together and compare Player with MCP. [Earlier simulations](demos/north-pier/README.md) use fictional repositories and local audio. Run `npm run demo:004d` for the [local manager](http://127.0.0.1:5176/) and [Soundings](http://127.0.0.1:5176/player). Run `npm --prefix demos/north-pier run dev` for the [standalone distributor change](http://127.0.0.1:5175/).
- The [prototype plan](docs/implementation-plan.md), [007 workstream](docs/work-packages/007-catalogue.md) and [decisions](docs/decisions.md) record what we tried, what worked and what remains open.

## Keep changes readable

- Keep tests and fixtures beside the feature they exercise. In Player, use [library](apps/player/library/) for saves, [reader](apps/player/reader/) for repository reads, [session](apps/player/session/) for listener permissions, [search](apps/player/search/) for MusicBrainz, [catalogue](apps/player/catalogue/) for artist releases and [playback](apps/player/playback/) for listening. Wire these together in [App.tsx](apps/player/App.tsx).
- Keep Artist's [forms](apps/artist/TrackForm.tsx) separate from [publication and verification](apps/artist/publish.ts). Put code used by both apps in [shared](shared/). Keep each app’s write permissions and operations in that app.
- Give each function one job. Prefer `const`, leave inputs unchanged and keep mutable state local.
- Use `npm run complexity` to review functions scoring above 10. CI allows up to 12. Extract a step when its name makes the caller easier to read.

Run `npm run check` to format-check, lint, type-check, run offline tests and build both frontends. GitHub Pages uses only `apps/player/dist/`. Artist builds to `apps/artist/dist/` and uses local sign-in. Run `npm --prefix mcp run check` and `npm --prefix demos/north-pier run check` separately. The local demo tests need loopback access. Run `npm run compare:004c` to compare the two current library readers.
