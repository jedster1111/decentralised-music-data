# Music library prototype

## Handoff · Milestone 1 · Read-only music library MCP server

Planning is complete. Jed chose [work package 001](work-packages/001-library-mcp.md) for the first implementation milestone. No implementation, feature branch or live MCP test yet. Start a fresh orchestrator chat for this package.

**Demo.** With the manager closed, ask an agent which artists the test listener saved and which appear only in track credits. The agent should be able to show the public records behind its answer. The same tool can help a reviewer check a player's display later. See [Brittany Ellich's Agent Apps](https://brittany-ellich.offprint.app/a/3n4vg6pm7gl23-agent-apps-interoperable-apps-your-personal-agent-can-use) for the inspiration.

**First steps.** Read the package and check the working tree. Record the local branch and starting commit before implementation. The manager currently lives at the repository root. The server should build independently against the shared Lexicons. Moving the manager, building players and adding public writes are outside this package.

## Starting point

- **Local examples.** Radiohead, *In Rainbows*, Queen's *Bohemian Rhapsody* and *North Pier* by The Tide Tables. *North Pier* has no catalogue ID and should remain visible even without a playback match.
- **Last verified public library.** A lookup by handle after the browser save found those four items plus Radiohead's *Nude* from *In Rainbows*. Check the live contents again during the MCP demo. No seeding or migration is needed.
- **Existing manager.** The UI requires the test account. Earlier browser checks verified anonymous repository reads by handle and DID. The existing publisher and reader share validation code. Only the manager has been built.
- **Latest offline check.** `npm run check` passed all 131 tests and the production build. This covered the manager. No live services were tested during this handoff.
- **Known validation gap.** The manager accepts a track title made entirely of spaces. The draft requires a nonblank title. The manager's missing-title test doesn't cover this case. Include it in the independent reader's malformed-record checks and flag any other disagreements with the draft.

See the [manager history](library-manager-history.md) for prior experiments and the [decision notes](decisions.md) for the reasons behind the current design.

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

## Deferred · A hosted personal library

Hosting and broader account access can proceed separately from the player. The deployment workflow, hosted OAuth metadata and production catalogue search are in place. The hosted journey remains unverified.

1. **Verify GitHub Pages.** GitHub saved the custom domain and uses [GitHub Actions](../.github/workflows/check.yml) to deploy `dist/` after checks pass on `main`. Check deployment, DNS and HTTPS at `https://music.jedthompson.co.uk/`. Confirm public `/client-metadata.json` returns HTTP 200 and `application/json` without redirects.
2. **Test with the dedicated account first.** Verify hosted sign-in, live search and repository operations. Agree on a test item with Jed before making public changes.
3. **Before widening access**, check MusicBrainz identification expectations and revisit the [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). Forcing Zod 4 broke OAuth error handling in the December dependency review. Exposure to oversized arrays remains uncertain.
4. **Support other listeners.** Use the authenticated account’s DID throughout, including [publication](../src/library/publishSave.ts) and [write verification](../src/library/writeChecks.ts). Test switching accounts and ensure pending operations cannot affect another listener. Explain public visibility before the first save. Keep seed and migration scripts restricted to the test account.
5. **Verify the full journey.** From the deployed URL, sign in with another account, search, save a track, close the browser, return and find it, change its release and remove it. Check live artist and release searches and permissions too. Record what was verified against the live services.
