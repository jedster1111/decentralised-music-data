# Decentralised Music Data

You should be able to cancel your last streaming subscription and still have a music library.

Imagine saving an album in a discovery app and opening a different player months later. The album is already in your library. The player can look for it on a streaming service or among your local files. Even if it can't find a playable copy, the album stays saved.

## What we're testing

Can another app reconstruct a listener's library using only their public AT Protocol repository and the [shared record definitions](lexicons/uk/co/jedthompson/music/library/)?

The working prototype is a web app for managing saved artists, releases and tracks. Each save lives in the listener's repository. MusicBrainz IDs help apps identify the music in each save.

A second client, the [local Music Library MCP server](mcp/README.md), reads the test account's public saves by handle. With the manager closed, an agent can distinguish saved artists from track credits and show the public records behind its answer. See the [demo and verification notes](docs/work-packages/001-library-mcp.md) and [two planned players](docs/player-experiments.md).

See the [library draft](docs/library.md) for how saves work, with [example records](examples/library/). The [prototype plan](docs/implementation-plan.md) tracks what we've tested and what's still open. The [decision notes](docs/decisions.md) explain the design choices.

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

Run `npm run check` for the manager's CI checks, including offline tests and a production build. Run `npm --prefix mcp run check` separately for the MCP server. Neither check needs an account.
