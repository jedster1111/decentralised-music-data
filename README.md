# Decentralised Music Data

You should be able to cancel your last streaming subscription and still have a music library.

Imagine saving an album in a discovery app and opening a different player months later. The album is already in your library. The player can look for it on a streaming service or among your local files. Even if it can't find a playable copy, the album stays saved.

## What we're testing

Can another app reconstruct a listener's library using only their public AT Protocol repository and the [shared record definitions](lexicons/uk/co/jedthompson/music/library/)?

The working prototype is a web app for managing saved artists, releases and tracks. Each save lives in the listener's repository. MusicBrainz IDs help apps identify the music in each save.

Two independent clients read the test account's public saves by handle. The [local Music Library MCP server](mcp/README.md) lets an agent distinguish saved artists from track credits and show the public records behind its answer. The [YouTube player](player/README.md) looks for videos and remembers which performance you prefer in this browser. Both work with the manager closed.

Our [distribution research](docs/work-packages/003-atproto-music-distribution.md) explored what artists and listeners could recover if a service disappeared. In the [artist catalogue draft](docs/artist-catalogue.md), The Tide Tables change distributors while the album, single and listener's save keep pointing to the same recording. The [North Pier demo](#try-the-distributor-change) lets you play through that change. The [004A review](docs/work-packages/004a-artist-catalogue.md#listener-reference-check) explains what the existing clients would need to read that save.

Use the [Lexicon reference](docs/lexicons.md) to look up record types, fields and examples. The [library draft](docs/library.md) explains how clients work with saves. The [prototype plan](docs/implementation-plan.md) tracks what we've tested and what's still open. The [decision notes](docs/decisions.md) explain the design choices.

## Which demos use real records?

| App | Where the data comes from | What changes |
| --- | --- | --- |
| [Library manager](#run-the-library-manager-locally) | The test account's public AT Protocol repository. MusicBrainz search uses samples by default. | Saves, edits and removals are public, even with sample search results. |
| [MCP server](#try-the-read-only-mcp-demo) and [Side A](#try-the-youtube-player) | The same public library. Side A also contacts MusicBrainz and YouTube. | Both read the library. Side A remembers video choices in this browser. |
| [Soundings with Apple Music](#follow-a-saved-recording-to-apple-music) | The test listener's public tracks, the test publisher's catalogue and Apple's embedded player. | The publisher and manager write public records. Soundings only reads them. |
| [Soundings with the local manager](#save-in-one-app-and-play-in-another) or [standalone](#try-the-distributor-change) | A fictional artist, simulated repositories and distributors, and locally generated audio. | Changes stay local. The standalone player starts with a fixed save. |

The public test account already has a *North Pier* save with a title and credit. Only the local demos link that track to a specific recording.

## Follow a saved recording to Apple Music

Run `npm run demo:005` from the root with Node 26, npm 12 and the root dependencies installed. [005](docs/work-packages/005-public-records.md#try-it-locally) uses two dedicated accounts. **Publishing and saving make real public changes.**

1. The [test publisher](http://127.0.0.1:5177/) publishes *Windowlicker* by Aphex Twin and its one-track test release.
2. In the [manager](http://127.0.0.1:5178/), sign in as the test listener and add the track. Close the manager.
3. In [Soundings](http://127.0.0.1:5179/), select *Windowlicker* marked **Artist catalogue** and press play inside Apple's player. **View records** shows how Soundings found the link.

Once the records exist, run just the player with `npm --prefix north-pier run apple` instead. The older MusicBrainz save of the same title has no link to the test publisher.

## Save in one app and play in another

With Node.js 26 and npm 12, run `npm ci` once at the repository root if dependencies aren't installed. Start both local apps with one command.

```sh
npm run demo:004d
```

In the [local manager](http://127.0.0.1:5176/), save *North Pier* from track 3 of *Low Water*. Close that tab and leave the server running. Open [Soundings](http://127.0.0.1:5176/player), choose your saved track and press play. Switch distributors, refresh the catalogue and play again. The [004D walkthrough](docs/work-packages/004d-save-and-play.md#try-it-locally) includes a catalogue outage and reset.

The listener's library, artist catalogue and audio all live on this computer. No sign-in or public writes are involved. Stopping the server clears the simulated library.

## Try the distributor change

Use Node.js 26 and npm 12 from the repository root. This standalone player generates two short audio clips locally. It needs no install, account or other app.

```sh
npm --prefix north-pier run dev
```

Open [North Pier](http://127.0.0.1:5175/) and play the saved studio recording. Switch the band's distributor, refresh the catalogue and play the same save again. Then withdraw the original and try the anniversary remaster. The band, save and distributors are fictional. See the [004B walkthrough](docs/work-packages/004b-distributor-change.md#try-it-locally).

## Try the YouTube player

Use Node.js 26 and npm 12. Run these commands from the repository root.

```sh
npm --prefix player ci
npm --prefix player run check
npm --prefix player run dev
```

Open [the player](http://127.0.0.1:5174/) with `music-data-test.bsky.social` and select *Windowlicker*. The player asks MusicBrainz for YouTube links when you select a recording. You can also supply a video link yourself. Your choice stays in this browser and leaves the public library untouched. See the [demo and verification notes](docs/work-packages/002-youtube-player.md).

## Try the read-only MCP demo

Use Node.js 26 LTS and npm 12. From the repository root, run the following commands. The server builds independently from the shared Lexicons. It needs no sign-in.

```sh
npm --prefix mcp ci
npm --prefix mcp run check
npm --prefix mcp run demo
```

The demo client discovers `get_library` and prints the current saves and AT URIs for `music-data-test.bsky.social`. Only the last command reads the live library. See [server setup](mcp/README.md) to ask an agent about the results.

## Run the library manager locally

The app only accepts the dedicated Bluesky test account `music-data-test.bsky.social`. **Saves and edits are public immediately.** Anyone can retain copies, including save dates, after deletion.

Use the latest Node.js 26 LTS release and npm 12 from the repository root.
If Node ships with npm 11, run `npm install --global npm@12` first.

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/) and sign in through Bluesky. Signing in publishes nothing.

Catalogue search uses local samples by default. Sign-in and library reads and writes always use the network. To search MusicBrainz directly from the browser, restart with `npm run dev:live`. Production builds use the same direct search. If MusicBrainz is busy, wait for the countdown and try again.

Use `npm run dev:record` to send searches through the local Vite server and save successful responses in `.musicbrainz/` for later local searches.

## Keep changes readable

- Keep tests and fixtures beside the feature they exercise. In the manager, use [library](src/library/) for saved records and changes, [reader](src/reader/) for repository reads, [session](src/session/) for sign-in and [search](src/search/) for catalogue search. Wire them together in [App.tsx](src/App.tsx).
- Give each function one job. Prefer `const`, leave inputs unchanged and keep mutable state local.
- Use `npm run complexity` to review functions scoring above 10. CI allows up to 12. Extract a step when its name makes the caller easier to read.

Run `npm run check` for the manager's CI checks, including offline tests and a production build. Run `npm --prefix mcp run check`, `npm --prefix player run check` and `npm --prefix north-pier run check` separately for the other clients. These checks need no account.
