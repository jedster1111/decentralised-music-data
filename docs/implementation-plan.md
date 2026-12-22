# Music library prototype

## Handoff · 004C · Read the same North Pier save in three clients

**Ready for Jed to try.** [004C](work-packages/004c-reader-interoperability.md#try-it-offline) is complete and independently reviewed on local branch `codex/004c-reader-interoperability`, starting at `3925487`. Run `npm run compare:004c` from the root. Jed's feedback and merge decision are pending.

**What worked.** The three readers agreed across 30 simulated cases. A alone keeps *North Pier* visible without an artist lookup. Add an exact MusicBrainz ID in either order and the manager recognises the save, MCP returns both IDs and Side A uses only the UUID for discovery. A and B find separate listener addresses. One MusicBrainz ID spanning both masters finds both saves. [Full checks](work-packages/004c-reader-interoperability.md#independent-review-and-checks) passed for all three clients.

**Recommendation.** Keep [one list of exact IDs](work-packages/004c-reader-interoperability.md#recommendation-for-jed) as the candidate for tracks. Hold the shared format and writes. The old readers drop even a valid A. Updated readers still drop the entire save for a distributor URI beside a valid ID. In [one additional case](work-packages/004c-reader-interoperability.md#what-survived), only the manager kept A beside `catalogue.123:x`. The collection name, domain rules and handling of bad IDs need agreement. Authenticity, migration and playback were outside this offline trial.

**Two possible demos.** Try showing *North Pier* read-only with a warning when one identifier is invalid, to see what an app can safely display and match. Or compare a separate recording field with the list in older clients, to see whether an upgrade can preserve existing saves and search membership.

**Question for the next chat.** If an app trusts one recording ID but rejects another on the same save, should the listener still see the track, and what should count as a match?

## Evidence from earlier packages

**[004B · Play North Pier after the band changes distributors](work-packages/004b-distributor-change.md#try-it-locally).** Complete and independently reviewed on `codex/004b-distributor-change`. Run `npm --prefix north-pier run dev` and open [Soundings](http://127.0.0.1:5175/). Play *North Pier*, select **New distributor**, refresh the catalogue and play again. Then withdraw the original and try track 3 on the anniversary edition.

**What worked.** The old URL returned 410. A fresh read found the same studio audio at Beacon without changing the save or any tracklist. Withdrawal left A saved and B available by choice. A failed read left availability unknown and recovered on refresh. [Desktop and narrow browser checks](work-packages/004b-distributor-change.md#browser-checks) caught a [buffered playback issue](decisions.md#artist-catalogue-design). The fix passed a browser retest. Nine demo tests, the standalone build and root checks passed.

**Still open.** The demo uses fictional records, two local distributors and an already confirmed recording. How a listener confirms the [unmatched save](../examples/library/track/3jzfcijpj2z2c.json), live provider behaviour and migration remain untested. The 003, 004A and 004B branches remain local and unmerged into `main`.

**[004A · Design an artist-controlled catalogue](work-packages/004a-artist-catalogue.md).** Design and independent review complete on `codex/004a-artist-catalogue`.

**The design.** In the [catalogue draft](artist-catalogue.md), the album and single share the band's recording AT URI. The Tide Tables update their source list in one place. Jed [agreed to try that same URI in the listener's `catalogueIds`](artist-catalogue.md#one-list-of-recording-identifiers) alongside conventional IDs for the same recording. The [existing save](../examples/library/track/3jzfcijpj2z2c.json) remains unmatched.

**Checked locally.** An [independent reviewer](work-packages/004a-artist-catalogue.md#independent-review) reconstructed 23 track positions across three releases and followed the source changes. With simulated responses, [all three current readers](work-packages/004a-artist-catalogue.md#listener-reference-check) skipped the entire save when it included a bare AT URI, even alongside a valid MusicBrainz ID. Test readers before enabling writes. No applications, Lexicons or saves changed. Publication, live playback and migration remain untested in 004A.

**[003 · ATProto-native music distribution and interoperability](work-packages/003-atproto-music-distribution.md).** Research and independent review are complete. No integration was selected. The applications and shared records are unchanged.

**What we verified.** [Replay *Run* from the publisher’s host](work-packages/003-public-trace.md#play-run-from-the-artists-host). Two public files played in a muted desktop player without plyr.fm delivery. For one album all 15 references matched. For another all 14 addresses resolved but every record version differed. A [public policy led to a Bazaar album](work-packages/003-purchases.md). A separate sample receipt signature verified locally. We didn't test live purchases, protected playback, host migration or a shutdown.

[002 · Independent YouTube player](work-packages/002-youtube-player.md) is complete and merged into local `main`.

**Live demo.** With both earlier apps off, Side A read the same eight save addresses as the [MCP demo](work-packages/001-library-mcp.md#live-demo). *Windowlicker* played from a MusicBrainz link. YouTube rejected the suggested *Nude* video, but a pasted live performance played and the preference survived a reload. Clearing it returned to discovery. No library records changed.

**What YouTube taught us.** A save identifies the recording, MusicBrainz can suggest a source and YouTube decides whether it can play here. In a [separate diagnostic retest](work-packages/002-youtube-player.md#why-videos-failed), six of eight videos returned YouTube error 150. One explicitly reported an age restriction. The other five gave no specific reason. MusicBrainz HTTP 503s were a separate, sometimes temporary obstacle to finding links.

**What should travel with the listener?** Jed found the failures frustrating. Remembering a working link can be essential to avoid repeating the search. A listener might also deliberately prefer a different performance. Side A stores both choices in this browser per save AT URI. Changing players loses that work. [Portable preferences](player-experiments.md#what-should-a-second-player-remember) remain an open question. The shared records are unchanged.

**Open issues from 001.** Jed asked about repeated reads and Tap. Each `get_library(handle)` call reads all three collections from the [dedicated account](decisions.md#read-only-music-library-mcp-server). Performance on larger libraries, caching and mirroring remain open. The manager also accepts whitespace-only names and titles and impossible save dates that the server flags. See the [review findings](work-packages/001-library-mcp.md#findings). The shared format is unchanged.

See the [manager history](library-manager-history.md) and [decision notes](decisions.md) for earlier work. [Brittany Ellich’s Agent Apps](https://brittany-ellich.offprint.app/a/3n4vg6pm7gl23-agent-apps-interoperable-apps-your-personal-agent-can-use) inspired the demo.

## Coordinating the work

Use one orchestrator chat per milestone. Link each local Markdown work package here and show which one is active. Once Jed approves a package, the orchestrator delegates implementation or research, arranges independent review and follows up on findings. Bring Jed the demo or research assessment and raise consequential choices as they arise.

Keep each package short enough for a fresh agent to pick up. Include what the listener should be able to do, what's out of scope, relevant files, acceptance criteria and how to verify them. Append the review findings, fixes, checks actually run, how to try the result and any remaining uncertainty to the same file.

Record the package's local branch and starting commit so a reviewer can find the full change. Agents may commit to that branch. Leave the merge into `main` for Jed to decide after trying the demo.

At the end of the milestone, replace the current status above with a short handoff. Include what was verified, Jed's feedback, any outstanding work and the next open question. Link to the relevant packages and [decisions](decisions.md) for detail.

## Product vision

Artists should be able to choose how to distribute their music and get paid without losing access to listeners. Listeners should be able to switch players without rebuilding their libraries or losing access to purchases. We want to learn how AT Protocol could let independent apps compete on listening, discovery and social features while artists and listeners retain control of their data.

This is a proof of concept. Prioritise a convincing demonstration and sound architecture over polish for everyday use. Make it clear which information comes from the listener, which comes from a catalogue and which choices belong to each application.

## Later experiments

- [Player experiments](player-experiments.md) include comparing local files with YouTube, album editions, track queues and matching. The order is open.
- A listener could ask an agent to save an album and see it in either player. Agree how to authorise and verify public changes before adding any write tools.
- An existing subscription service such as Apple Music could offer another playback comparison. Check access requirements and actual playback before assuming availability.

## Deferred · A hosted personal library

Hosting and broader account access can proceed separately from the player. The deployment workflow, hosted OAuth metadata and production catalogue search are in place. The hosted journey remains unverified.

1. **Verify GitHub Pages.** GitHub saved the custom domain and uses [GitHub Actions](../.github/workflows/check.yml) to deploy `dist/` after checks pass on `main`. Check deployment, DNS and HTTPS at `https://music.jedthompson.co.uk/`. Confirm public `/client-metadata.json` returns HTTP 200 and `application/json` without redirects.
2. **Test with the dedicated account first.** Verify hosted sign-in, live search and repository operations. Agree on a test item with Jed before making public changes.
3. **Before widening access**, check MusicBrainz identification expectations and revisit the [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). Forcing Zod 4 broke OAuth error handling in the December dependency review. Exposure to oversized arrays remains uncertain.
4. **Support other listeners.** Use the authenticated account’s DID throughout, including [publication](../src/library/publishSave.ts) and [write verification](../src/library/writeChecks.ts). Test switching accounts and ensure pending operations cannot affect another listener. Explain public visibility before the first save. Keep seed and migration scripts restricted to the test account.
5. **Verify the full journey.** From the deployed URL, sign in with another account, search, save a track, close the browser, return and find it, change its release and remove it. Check live artist and release searches and permissions too. Record what was verified against the live services.
