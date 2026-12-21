# Music library prototype

## Handoff · Milestone 2 complete

**No active work package.** Jed approved [002 · Independent YouTube player](work-packages/002-youtube-player.md) for merge into local `main`. Nothing was pushed. Agree the next question with Jed before opening a package.

**Live demo.** With both earlier apps off, Side A read the same eight save addresses as the [MCP demo](work-packages/001-library-mcp.md#live-demo). *Windowlicker* played from a MusicBrainz link. YouTube rejected the suggested *Nude* video, but a pasted live performance played and the preference survived a reload. Clearing it returned to discovery. No library records changed.

**What YouTube taught us.** A save identifies the recording, MusicBrainz can suggest a source and YouTube decides whether it can play here. In a [separate diagnostic retest](work-packages/002-youtube-player.md#why-videos-failed), six of eight videos returned YouTube error 150. One explicitly reported an age restriction. The other five gave no specific reason. MusicBrainz HTTP 503s were a separate, sometimes temporary obstacle to finding links.

**What should travel with the listener?** Jed found the failures frustrating. Remembering a working link can be essential to avoid repeating the search. A listener might also deliberately prefer a different performance. Side A stores both choices in this browser per save AT URI. Changing players loses that work. [Portable preferences](player-experiments.md#what-should-a-second-player-remember) remain an open question. The shared records are unchanged.

**Next chat.** Would Jed like to test playback through an existing subscription or explore how artists could make music available to independent players directly? Both directions are open. Jed is less interested in tackling missing local files and folder organisation right now.

- **An existing service such as Apple Music.** Can an independent app use a listener's subscription to play the same saved recordings? Check access requirements and actual playback for those tracks before assuming availability.
- **[Artist-led distribution](music-distribution.md).** Trace *North Pier* from an artist's published offer to playback in two apps. Who hosts the audio, how do players find it, who gets paid and how could the second app recognise an earlier purchase?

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

- [Player experiments](player-experiments.md) include comparing local files with YouTube, album editions, track queues and matching. The order is open.
- A listener could ask an agent to save an album and see it in either player. Agree how to authorise and verify public changes before adding any write tools.
- [Artist-led music distribution](music-distribution.md) explores how artists could publish once, set their own terms and reach listeners across players. Could listeners pay directly and keep spending predictable?

## Deferred · A hosted personal library

Hosting and broader account access can proceed separately from the player. The deployment workflow, hosted OAuth metadata and production catalogue search are in place. The hosted journey remains unverified.

1. **Verify GitHub Pages.** GitHub saved the custom domain and uses [GitHub Actions](../.github/workflows/check.yml) to deploy `dist/` after checks pass on `main`. Check deployment, DNS and HTTPS at `https://music.jedthompson.co.uk/`. Confirm public `/client-metadata.json` returns HTTP 200 and `application/json` without redirects.
2. **Test with the dedicated account first.** Verify hosted sign-in, live search and repository operations. Agree on a test item with Jed before making public changes.
3. **Before widening access**, check MusicBrainz identification expectations and revisit the [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). Forcing Zod 4 broke OAuth error handling in the December dependency review. Exposure to oversized arrays remains uncertain.
4. **Support other listeners.** Use the authenticated account’s DID throughout, including [publication](../src/library/publishSave.ts) and [write verification](../src/library/writeChecks.ts). Test switching accounts and ensure pending operations cannot affect another listener. Explain public visibility before the first save. Keep seed and migration scripts restricted to the test account.
5. **Verify the full journey.** From the deployed URL, sign in with another account, search, save a track, close the browser, return and find it, change its release and remove it. Check live artist and release searches and permissions too. Record what was verified against the live services.
