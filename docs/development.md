# Developing the prototype

[Run Player and Artist](../README.md#run-player-and-artist) with Node.js 26 LTS and npm 12. Use the [development checks](#development-checks) below to verify changes.

## Code quality

- Give each function one job. Write at a consistent level of abstraction so readers can follow the intent without inspecting every implementation detail.
- Prefer `const`, pure functions and immutable transformations. Keep mutation local and use it deliberately when it makes the logic easier to follow.
- Keep related behaviour together. Separate domain logic from UI, network requests and other side effects where practical.
- Prefer simple, concrete implementations over speculative abstractions.
- Run `npm run complexity` to review functions scoring above 10. CI allows up to 12. Extract a step when its name makes the caller easier to read. Avoid arbitrary helpers just to meet the limit.
- When refactoring, preserve observable behaviour and add regression tests where existing coverage is insufficient.

## Where code belongs

- Keep tests and fixtures beside the feature they exercise. In Player, use [library](../apps/player/library/) for saves, [reader](../apps/player/reader/) for repository reads, [session](../apps/player/session/) for listener permissions, [search](../apps/player/search/) for MusicBrainz, [catalogue](../apps/player/catalogue/) for artist releases and [playback](../apps/player/playback/) for listening. Wire these together in [App.tsx](../apps/player/App.tsx).
- Keep Artist's [forms](../apps/artist/TrackForm.tsx) separate from [publication and verification](../apps/artist/publish.ts). Put code used by both apps in [shared](../shared/). Keep each app’s write permissions and operations in that app.

## Development checks

Run `npm run check` to format-check, lint, type-check, run offline tests (including local loopback connections) and build both frontends. The default Player build goes to `apps/player/dist/`. Artist builds to `apps/artist/dist/`. Both builds include their own OAuth metadata. The [cluster images](hosting/releases.md#browser-images) use a separate Player build with Catalogue enabled.

Run `npm --prefix mcp run check` and `npm --prefix demos/north-pier run check` separately. The local demo tests need loopback access. With dependencies installed in the root and `mcp/`, run `npm run compare:004c` to compare Player and MCP. For deployment changes, also run the [offline hosting checks](../hosting/README.md#try-the-safeguards-offline).
