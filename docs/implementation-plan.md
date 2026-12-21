# Music library prototype

## Handoff · Milestone 1 complete

**No active work package.** [001 · Read-only Music Library MCP server](work-packages/001-library-mcp.md) is complete and merged into local `main` with Jed's approval. Nothing was pushed.

**Next orchestrator chat.** Ask Jed which question the [first player experiment](player-experiments.md) should answer before opening a new package.

- **Browse the library.** Can a fresh browser reconstruct the library from a handle and distinguish explicit saves from credits? Use the [MCP demo](../mcp/README.md#try-it-live) separately to compare AT URIs.
- **Browse and play one track.** Can the listener go from a handle to hearing a saved recording? A manually checked YouTube video would test playback while leaving automatic matching for later.

Either demo should work with both the manager and MCP server switched off.

**Live demo.** On 21 December 2026 an MCP SDK client found one artist, two releases and five tracks for `music-data-test.bsky.social`. All eight saves matched independent public PDS reads. Radiohead was the only explicitly saved artist. *North Pier* remained visible without a catalogue ID. The [demo answer and AT URIs](work-packages/001-library-mcp.md#live-demo) capture that day's results. Jed's own chat client remains untested.

**Offline checks.** The server generates its own bindings from the shared Lexicons. It built and passed all 13 tests without the manager. The four examples, pagination, incomplete reads and malformed records are covered by `npm --prefix mcp run check`. Root `npm run check` passed the manager's 131 tests and production build.

**Open issues from 001.** Jed asked about repeated reads and Tap. Each `get_library(handle)` call reads all three collections from the [dedicated account](decisions.md#read-only-music-library-mcp-server). Performance on larger libraries, caching and mirroring remain open. The manager also accepts whitespace-only names and titles and impossible save dates that the server flags. See the [review findings](work-packages/001-library-mcp.md#findings). The shared format is unchanged.

See the [manager history](library-manager-history.md) and [decision notes](decisions.md) for earlier work. [Brittany Ellich’s Agent Apps](https://brittany-ellich.offprint.app/a/3n4vg6pm7gl23-agent-apps-interoperable-apps-your-personal-agent-can-use) inspired the demo.

## Coordinating the work

Use one orchestrator chat per milestone. Link each local Markdown work package here and show which one is active. Once Jed approves a package, the orchestrator coordinates implementation and independent review through subagents, follows up on fixes and brings a working demo back to Jed. Bring consequential choices back to the chat as they arise.

Keep each package short enough for a fresh agent to pick up. Include what the listener should be able to do, what's out of scope, relevant files, acceptance criteria and how to verify them. Append the review findings, fixes, checks actually run, how to try the result and any remaining uncertainty to the same file.

Record the package's local branch and starting commit so a reviewer can find the full change. Agents may commit to that branch. Leave the merge into `main` for Jed to decide after trying the demo.

At the end of the milestone, replace the current status above with a short handoff. Include what was verified, Jed's feedback, any outstanding work and the next open question. Link to the relevant packages and [decisions](decisions.md) for detail.

## Product vision

Listeners should be able to switch streaming providers without rebuilding their music libraries. The listener keeps the library metadata in their own AT Protocol repository. A new service can use those saves from day one. That could make it easier for services to compete on the listening experience, recommendations and social features.

This is a proof of concept. Prioritise a convincing demonstration and sound architecture over polish for everyday use. Make it clear which information comes from the listener, which comes from a catalogue and which choices belong to each application.

## Later experiments

- [YouTube and local playback](player-experiments.md) will test whether two independent apps can offer different ways to listen to the same library. A local file player is Jed's preferred second player. Track queues, artist playback, matching, caching and mirroring remain open.
- A listener could ask an agent to save an album and see it in either player. Agree how to authorise and verify public changes before adding any write tools.
- [Artist-led music distribution](music-distribution.md) explores how artists could publish once, set their own terms and reach listeners across players. Could listeners pay directly and keep spending predictable?

## Deferred · A hosted personal library

Hosting and broader account access can proceed separately from the player. The deployment workflow, hosted OAuth metadata and production catalogue search are in place. The hosted journey remains unverified.

1. **Verify GitHub Pages.** GitHub saved the custom domain and uses [GitHub Actions](../.github/workflows/check.yml) to deploy `dist/` after checks pass on `main`. Check deployment, DNS and HTTPS at `https://music.jedthompson.co.uk/`. Confirm public `/client-metadata.json` returns HTTP 200 and `application/json` without redirects.
2. **Test with the dedicated account first.** Verify hosted sign-in, live search and repository operations. Agree on a test item with Jed before making public changes.
3. **Before widening access**, check MusicBrainz identification expectations and revisit the [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). Forcing Zod 4 broke OAuth error handling in the December dependency review. Exposure to oversized arrays remains uncertain.
4. **Support other listeners.** Use the authenticated account’s DID throughout, including [publication](../src/library/publishSave.ts) and [write verification](../src/library/writeChecks.ts). Test switching accounts and ensure pending operations cannot affect another listener. Explain public visibility before the first save. Keep seed and migration scripts restricted to the test account.
5. **Verify the full journey.** From the deployed URL, sign in with another account, search, save a track, close the browser, return and find it, change its release and remove it. Check live artist and release searches and permissions too. Record what was verified against the live services.
