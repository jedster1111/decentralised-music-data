# Decentralised Music Data

You should be able to cancel your last streaming subscription and still have a music library.

## One library, many apps

Spotify brings music discovery, library management and playback together in one service. What if you could choose a different app for each?

Imagine discovering *North Pier* in an app dedicated to your local music scene. You save it there, organise it in another app and open your favourite player to listen. The track is already in your library.

In our prototype, artists publish releases, recordings and streaming links in their own AT Protocol accounts. You keep your saves in yours. Both sets of records are public, so any app that understands the [record formats](docs/lexicons.md) can read them. A save can point to the artist’s recording and stay valid even when the streaming link changes.

Independent apps could then compete at each layer. A new discovery service could build on the catalogues artists have already published. A new player could start with the library you’ve spent years building.

## Try it without signing in

1. Open [Player](https://music.jedthompson.co.uk/) and choose **Open public library**.
2. Expand **Artist catalogue**, search for **tide** and choose **The Tide Tables**. Open *North Pier (Single)*.
3. In the library, choose **Listen** beside the *North Pier* save marked **Recording AT URI**. Compare **Listener save** with **Publisher recording**. The listener kept the original title when the band renamed the recording *Loud Bark*.

[Artist](https://artist.jedthompson.co.uk/) shows the publisher’s view. You can also [run the same artist search over HTTP](https://catalogue.jedthompson.co.uk/artists?q=tide).

[Run locally](#run-player-and-artist) · [How the apps work](docs/architecture.md) · [Hosting and deployment](docs/hosting.md) · [Record formats](docs/lexicons.md) · [All documentation](docs/README.md)

## Run Player and Artist

Use Node.js 26 LTS and npm 12 from the repository root. Install once, then start both apps.

```sh
npm ci
npm run dev
```

Use the exact addresses below for local sign-in. The apps have separate sessions and each checks the signed-in account. To start just one, use its command in place of `npm run dev`.

| App | Run separately | Test account |
| --- | --- | --- |
| [Player](http://127.0.0.1:5174/) manages the listener’s library | `npm run dev:player` | `music-data-test.bsky.social` |
| [Artist](http://127.0.0.1:5180/) publishes singles and edits the band’s profile and recordings | `npm run dev:artist` | `thetidetables.bsky.social` |

**Local and hosted apps use the same public records.** Signing in publishes nothing. Saves, dates, catalogue edits and removals are public immediately. Anyone can keep copies.

### Listen without signing in

1. In the public library, use **Listen** beside *Windowlicker* marked **Recording AT URI**. Press Play in Apple Music. **Publisher recording** and **Listener save** show how the save leads to the current link.
2. Choose the separate **6:06** *Windowlicker* entry. Player checks MusicBrainz for YouTube links. Try another match, search YouTube or paste a video link. **Prefer this video** remembers your choice in this browser for that save. **Clear preference** returns to the available matches.

### Discover an artist through Catalogue

Local Player reads singles directly from The Tide Tables’ repository by default. For the same search as hosted Player, [run Catalogue locally](docs/running-catalogue.md) and open [Player with Catalogue](http://127.0.0.1:5174/?catalogue). Follow the [**tide** search above](#try-it-without-signing-in) or [repeat the lookup over HTTP](docs/catalogue-api.md#follow-a-release) without either frontend.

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

The [Music Library MCP demo](mcp/README.md#try-it-live) reads the same public saves independently. To try saving and listening without changing public data, use the [North Pier simulations](demos/north-pier/README.md).

The [documentation index](docs/README.md) links to the record and API references. [Working notes](docs/working/README.md) collect design drafts, decisions and experiment results.

## Keep changes readable

- Keep tests and fixtures beside the feature they exercise. In Player, use [library](apps/player/library/) for saves, [reader](apps/player/reader/) for repository reads, [session](apps/player/session/) for listener permissions, [search](apps/player/search/) for MusicBrainz, [catalogue](apps/player/catalogue/) for artist releases and [playback](apps/player/playback/) for listening. Wire these together in [App.tsx](apps/player/App.tsx).
- Keep Artist's [forms](apps/artist/TrackForm.tsx) separate from [publication and verification](apps/artist/publish.ts). Put code used by both apps in [shared](shared/). Keep each app’s write permissions and operations in that app.
- Give each function one job. Prefer `const`, leave inputs unchanged and keep mutable state local.
- Use `npm run complexity` to review functions scoring above 10. CI allows up to 12. Extract a step when its name makes the caller easier to read.

Run `npm run check` to format-check, lint, type-check, run offline tests and build both frontends. The default Player build goes to `apps/player/dist/`. Artist builds to `apps/artist/dist/`. Both builds include their own OAuth metadata. The [cluster images](docs/hosting/releases.md#browser-images) use a separate Player build with Catalogue enabled.

Run `npm --prefix mcp run check` and `npm --prefix demos/north-pier run check` separately. The local demo tests need loopback access. Run `npm run compare:004c` to compare the two current library readers.
