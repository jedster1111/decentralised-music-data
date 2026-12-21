# Decentralised Music Data

You should be able to cancel your last streaming subscription and still have a music library.

Imagine saving an album in a discovery app and opening a different player months later. The album is already in your library. The player can look for it on a streaming service or among your local files. Even if it can't find a playable copy, the album stays saved.

## What we're testing

Can another app reconstruct a listener's library using only their public AT Protocol repository and the [shared record definitions](lexicons/uk/co/jedthompson/music/library/)?

The working prototype is a web app for managing saved artists, releases and tracks. Each save lives in the listener's repository. MusicBrainz IDs help apps identify the music in each save.

Our first new client will be a [local, read-only MCP server](docs/work-packages/001-library-mcp.md). With the manager closed, an agent should be able to read the public library by handle, explain which artists were explicitly saved and show the records behind its answer.

The MCP server and [two planned players](docs/player-experiments.md) will live in this repository as independently buildable apps. Only the manager exists today.

See the [library draft](docs/library.md) for how saves work, with [example records](examples/library/). The [prototype plan](docs/implementation-plan.md) tracks what we've tested and what's still open. The [decision notes](docs/decisions.md) explain the design choices.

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

Run `npm run check` for the same checks as CI, including offline tests and a production build. No account is needed.
