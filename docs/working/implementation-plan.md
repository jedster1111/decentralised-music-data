# Music library prototype

## Active · 008 · Host the prototype

**[008G2 · Pages retired](work-packages/008g2-retire-pages.md#retirement-verified).** [PR #12](https://github.com/jedster1111/decentralised-music-data/pull/12) merged as `0a3804f` and published no app. We removed the domain binding and disabled this repository's Pages site. London served the same Player script and OAuth metadata. Open [Player](https://music.jedthompson.co.uk/), choose **Open public library**, expand **Artist catalogue** and search **tide**. The in-app browser now finds **The Tide Tables** signed out.

**[008G1 · Automatic delivery verified](work-packages/008g1-app-delivery.md#player-only-proof--24-december-2026).** [PR #10](https://github.com/jedster1111/decentralised-music-data/pull/10) brought all three apps under Flux. [PR #11](https://github.com/jedster1111/decentralised-music-data/pull/11) reached London in 126 seconds. Only Player changed pods. Open [Player](https://music.jedthompson.co.uk/) and expand **Artist catalogue** in the public library to see **Try tide**. The two-second probe timeout also arrived. Artist and Catalogue remain at `cc4430c`, Player at `405e4e6`.

**[008G · Player live in London](work-packages/008g-player-cutover.md#public-cutover--23-december-2026).** [Open Player](https://music.jedthompson.co.uk/) in Chrome, open the public library, expand **Artist catalogue** and search **tide**. Chrome passed both session restoration and fresh sign-in with the original listener permissions. After reload, *North Pier (Single)* showed *Loud Bark* as **In library**. Sign-out persisted and public search worked. The in-app browser still showed the earlier **Singles** view.

**[008F · Artist live](work-packages/008f-hosted-apps.md#public-rollout).** [Open Artist](https://artist.jedthompson.co.uk/) to see The Tide Tables and three recordings. The publisher session survived a reload. After sign-out, a second reload showed only public controls.

**[008E · Public Catalogue verified](work-packages/008e-public-catalogue.md#public-demo).** [Find The Tide Tables](https://catalogue.jedthompson.co.uk/artists?q=tide) and [open North Pier](https://catalogue.jedthompson.co.uk/release?uri=at%3A%2F%2Fdid%3Aplc%3Aghxhnq7kuk2yazw23k3tnoau%2Fuk.co.jedthompson.music.catalogue.release%2F3n5c54naqvl2l). The [three public GETs](../../apps/catalogue/api.md#follow-a-release) returned the same release as the private index.

**Running in London.** One worker, one regional load balancer, 10 GiB of volumes and Spaces cost about **$30/month** before usage and tax. Keep running within $40. Check the first updated [transfer report](work-packages/008e-public-catalogue.md#cost-and-follow-up) on 24 December. Team spend alerts cannot enforce this budget. [Withdraw just the edge](../../hosting/kubernetes/edge/README.md#withdraw) if needed. Check the [private feed](../../hosting/kubernetes/README.md#reconnect-to-the-running-demo) separately.

**[Release guide](../../hosting/README.md#release-an-app).** Checked changes on protected `main` now publish affected apps to GHCR. Compare Flux readiness and HTTPS separately. Suspend reconciliation before manual maintenance. Only 13m CPU and about 179 MiB remain unreserved. [008D was skipped](work-packages/008d-live-discovery.md). Missed edits and withdrawals remain possible. Keep [older Catalogue snapshots and images](work-packages/008e-public-catalogue.md#private-update) private because they can expose inactive publishers.

**Question for Jed.** Shall we try [008H](work-packages/008h-hosted-demo.md) to see whether a listener can save a new single and follow its edited link from another network with the development machine off?

## Handoff · 007 · Independent music catalogue

All five [007 packages](work-packages/007-catalogue.md) are complete. Each had a package lead, an implementer and a separate reviewer. The local branches build on one another from `1e731d5` through `codex/007a-observe-tap` to `codex/007e-player-catalogue`. The last branch starts at `6872949` and contains the full workstream. Jed decides whether to merge.

**Try the saved single.** Open [Player with Catalogue](http://127.0.0.1:5174/?catalogue), choose **Open public library** if prompted and search **Artist catalogue** for “tide”. Choose **The Tide Tables** and open *Loud Bark (007 test single)*. The recording now says *Loud Bark (007 link test)* and shows **In library**. Choose **Listen** on the saved *Loud Bark (007 test)* to follow the artist's new link. Another client can start with [artist search](http://127.0.0.1:8787/artists?q=tide) and [follow the release over HTTP](../../apps/catalogue/api.md).

**Restart locally.** Run `npm run dev` and `npm run catalogue -- serve .catalogue/discovery-review.sqlite` in separate terminals. This copy includes the published test single. Tap is stopped to save bandwidth. To follow new edits, stop the read-only server and start the [matching Tap volume and index](work-packages/007d-discover-publishers.md#review-and-handoff). For a new installation, [build a fresh pair](../running-catalogue.md#discover-publishers).

| Package | What we verified |
| --- | --- |
| [007A · Observe Tap](work-packages/007a-observe-tap.md) | Tap delivered five records, then a real title edit and its restoration in under a second each. It received about 3.9 MB/s in one sample. |
| [007B · Rebuild the catalogue](work-packages/007b-catalogue-index.md) | Tap queued an edit while Catalogue was down. After recovery and restoration, both the original index and a fresh rebuild matched the five public records. |
| [007C · Query Catalogue](work-packages/007c-catalogue-api.md) | The reviewer used the HTTP guide alone to find *North Pier (Single)* and its recording, titled *Loud Bark* on the test account. |
| [007D · Discover publishers](work-packages/007d-discover-publishers.md) | Two clean starts found The Tide Tables without a DID list in 2.86 and 2.71 seconds. *Windowlicker* credits Aphex Twin, who has no profile in this index. |
| [007E · Browse in Player](work-packages/007e-player-catalogue.md) | The new single reached the index in 1.09 seconds. After the listener saved it, a title and link edit arrived in 0.22 seconds. The saved title and CID stayed unchanged. |

**Live checks.** The [new release, recording and one listener save](work-packages/007e-player-catalogue.md#live-trial--23-december-2026) remain public on the test accounts. We restored the earlier temporary edits. All seven indexed records matched the publisher's repository by URI, CID and value. SQLite's integrity check passed. With Catalogue and Tap off, Player still read all nine saves, found a local MusicBrainz sample and opened the updated YouTube embed. Retry restored browsing both signed in and signed out. We checked desktop and narrow layouts. Actual playback and upstream MusicBrainz search remain untested.

**Implementation checks.** Jed left the API choice to us. We chose [plain HTTP and JSON](decisions.md#independent-music-catalogue) so clients can try the response while it evolves. The record Lexicons are unchanged. `npm run check` passed all 270 tests and both builds. MCP passed 14 tests and North Pier passed 11. `npm run compare:004c` agreed on 39 shared cases. The [numeric domain difference](work-packages/004c-reader-interoperability.md#what-survived) remains. `npm run complexity` reported eight existing warnings outside the changed functions.

**Possible next demos.** Watch a publisher create its first music profile while Tap is running to learn whether new artists become searchable. Or edit a recording with Tap stopped and compare a restart with a fresh rebuild to see which changes can go missing.

**Deferred after discussion.** A publisher can credit a guest who has no profile. An impersonator can create a convincing profile. Jed left [artist attribution and discovery](artist-attribution.md) open for a future workstream, including whether we should assess claims of authorship at all.

## Handoff · 006 · Player and Artist

[006](work-packages/006-player-artist.md) is on local `codex/006-player-artist`, starting at `5a084ff` on unmerged 005. Jed chose to include publishing new one-track singles and finding them in Player. The merge decision stays with Jed.

**Try it.** Run `npm run dev` at the root. [Player](http://127.0.0.1:5174/) combines listening with library management. [Artist](http://127.0.0.1:5180/) edits the public profile, publishes singles and updates recording titles and links. Follow the [walkthrough](../running-catalogue.md#publish-a-single-and-save-it) with the two test accounts. The [Lexicons](../lexicons.md#current-app-support) are unchanged.

**Checked.** Both apps read the live data signed out. Player showed eight tracks, two releases and one artist. The two *Windowlicker* saves played separately through Apple Music and YouTube. [All 266 tests and both frontend builds passed](work-packages/006-player-artist.md#verification). The tests exercised writes with simulated responses. Live sign-in and writes, narrow screens and subscriber playback remain unverified.

**Possible next demos.** Publish a single, save it and change its link on the test accounts to verify the same live save follows the edit. Or revisit the save from MCP after changing the artist name to compare what a second reader sees with the current catalogue.

**Question for Jed.** Which would you like to check first, following an edited link or comparing the updated catalogue with the saved credit?

## Evidence from earlier packages

**[005 · Follow a saved recording to Apple Music](work-packages/005-public-records.md#live-verification).** On `codex/005-public-records`, the publisher, manager and independent Soundings player demonstrated a [public save and Apple preview](work-packages/005-public-records.md#try-it-locally). A [temporary profile rename](work-packages/005-public-records.md#artist-profile-follow-up) changed the default catalogue credits while preserving the explicit Aphex Twin credit and the listener's saved copy. The original artist name was restored.

**[004D · Save from an artist's catalogue and play in another app](work-packages/004d-save-and-play.md#try-it-locally).** Complete and independently reviewed on `codex/004d-save-and-play`, starting at `19744ae` on local `main`. Run `npm run demo:004d` from the root. Save *North Pier* from *Low Water* in the [local manager](http://127.0.0.1:5176/), close the tab and open [Soundings](http://127.0.0.1:5176/player). **Reset demo** in the manager clears the simulated library.

**What worked.** A [fresh player](work-packages/004d-save-and-play.md#browser-evidence) played the actual write at Harbour, then identical studio audio at Beacon after Harbour returned 410. The save and all tracklists stayed unchanged. A catalogue outage left the title, credit and album readable. Withdrawal left A saved without substituting B. [Review and checks](work-packages/004d-save-and-play.md#independent-review-and-checks) covered simultaneous saves, failed writes and independent recovery of the simulation controls.

**[004C · Read the same North Pier save in three clients](work-packages/004c-reader-interoperability.md#try-it-offline).** Complete and independently reviewed on `codex/004c-reader-interoperability`. Run `npm run compare:004c` from the root to compare the two remaining readers, Player and MCP. Packages 003 through 004C are merged into local `main`.

**What worked.** The three readers agreed across 30 simulated cases. A alone keeps *North Pier* visible without an artist lookup. Add an exact MusicBrainz ID in either order and the manager recognises the save, MCP returns both IDs and Side A uses only the UUID for discovery. A and B find separate listener addresses. One MusicBrainz ID spanning both masters finds both saves. [Full checks](work-packages/004c-reader-interoperability.md#independent-review-and-checks) passed for all three clients.

**Still open.** [One list of exact IDs](work-packages/004c-reader-interoperability.md#recommendation-for-jed) remains a candidate for tracks. The readers still drop the entire save for a distributor URI beside a valid ID. In [one additional case](work-packages/004c-reader-interoperability.md#what-survived), only the manager kept A beside `catalogue.123:x`. The collection name, domain rules and handling of bad IDs need agreement. Authenticity, migration and playback were outside this offline trial.

**Jed's choice.** Prioritise the [best record structure](decisions.md#artist-catalogue-design) while we control the pre-release clients. Next, connect catalogue browsing, a simulated library write and playback in an independent app. Keep the whole journey local and leave MusicBrainz out.

**[004B · Play North Pier after the band changes distributors](work-packages/004b-distributor-change.md#try-it-locally).** Complete and independently reviewed on `codex/004b-distributor-change`. Run `npm --prefix demos/north-pier run dev` and open [Soundings](http://127.0.0.1:5175/). Play *North Pier*, select **New distributor**, refresh the catalogue and play again. Then withdraw the original and try track 3 on the anniversary edition.

**What worked.** The old URL returned 410. A fresh read found the same studio audio at Beacon without changing the save or any tracklist. Withdrawal left A saved and B available by choice. A failed read left availability unknown and recovered on refresh. [Desktop and narrow browser checks](work-packages/004b-distributor-change.md#browser-checks) caught a [buffered playback issue](decisions.md#artist-catalogue-design). The fix passed a browser retest. Nine demo tests, the standalone build and root checks passed.

**Still open.** The demo uses fictional records, two local distributors and an already confirmed recording. How a listener confirms the [unmatched save](../../examples/library/track/3jzfcijpj2z2c.json), live provider behaviour and migration remain untested.

**[004A · Design an artist-controlled catalogue](work-packages/004a-artist-catalogue.md).** Design and independent review complete on `codex/004a-artist-catalogue`.

**The design.** In the [catalogue draft](artist-catalogue.md), the album and single share the band's recording AT URI. The Tide Tables update their source list in one place. Jed [agreed to try that same URI in the listener's `catalogueIds`](artist-catalogue.md#one-list-of-recording-identifiers) alongside conventional IDs for the same recording. The [existing save](../../examples/library/track/3jzfcijpj2z2c.json) remains unmatched.

**Checked locally.** An [independent reviewer](work-packages/004a-artist-catalogue.md#independent-review) reconstructed 23 track positions across three releases and followed the source changes. With simulated responses, [all three current readers](work-packages/004a-artist-catalogue.md#listener-reference-check) skipped the entire save when it included a bare AT URI, even alongside a valid MusicBrainz ID. Test readers before enabling writes. No applications, Lexicons or saves changed. Publication, live playback and migration remain untested in 004A.

**[003 · ATProto-native music distribution and interoperability](work-packages/003-atproto-music-distribution.md).** Research and independent review are complete. No integration was selected. The applications and shared records are unchanged.

**What we verified.** [Replay *Run* from the publisher’s host](work-packages/003-public-trace.md#play-run-from-the-artists-host). Two public files played in a muted desktop player without plyr.fm delivery. For one album all 15 references matched. For another all 14 addresses resolved but every record version differed. A [public policy led to a Bazaar album](work-packages/003-purchases.md). A separate sample receipt signature verified locally. We didn't test live purchases, protected playback, host migration or a shutdown.

[002 · Independent YouTube player](work-packages/002-youtube-player.md) is complete and merged into local `main`.

**Live demo.** With both earlier apps off, Side A read the same eight save addresses as the [MCP demo](work-packages/001-library-mcp.md#live-demo). *Windowlicker* played from a MusicBrainz link. YouTube rejected the suggested *Nude* video, but a pasted live performance played and the preference survived a reload. Clearing it returned to discovery. No library records changed.

**What YouTube taught us.** A save identifies the recording, MusicBrainz can suggest a source and YouTube decides whether it can play here. In a [separate diagnostic retest](work-packages/002-youtube-player.md#why-videos-failed), six of eight videos returned YouTube error 150. One explicitly reported an age restriction. The other five gave no specific reason. MusicBrainz HTTP 503s were a separate, sometimes temporary obstacle to finding links.

**What should travel with the listener?** Jed found the failures frustrating. Remembering a working link can be essential to avoid repeating the search. A listener might also deliberately prefer a different performance. Side A stores both choices in this browser per save AT URI. Changing players loses that work. [Portable preferences](player-experiments.md#what-should-a-second-player-remember) remain an open question. The shared records are unchanged.

**Open issues from 001.** Jed asked about repeated reads and Tap. Each `get_library(handle)` call reads all three collections from the [dedicated account](decisions.md#read-only-music-library-mcp-server). Performance on larger libraries, caching and mirroring remain open. The original manager accepted whitespace-only names and titles and impossible save dates. Player now skips these records. See the [review findings](work-packages/001-library-mcp.md#findings). The shared format is unchanged.

See the [manager history](library-manager-history.md) and [decision notes](decisions.md) for earlier work. [Brittany Ellich’s Agent Apps](https://brittany-ellich.offprint.app/a/3n4vg6pm7gl23-agent-apps-interoperable-apps-your-personal-agent-can-use) inspired the demo.

## Coordinating the work

Use one orchestrator chat for the whole workstream. Link each local Markdown work package here and show which one is active. Once Jed approves a package, brief the implementer or researcher and independent reviewer directly. Follow the [orchestration and review instructions](../../AGENTS.md#orchestrating-a-workstream).

Open each brief with the question Jed wants answered and the smallest result that would answer it. Give the reviewer the brief and the full change or research evidence. Ask what can be simplified and which findings block the demo. The orchestrator resolves blockers, raises consequential choices with Jed and presents the result.

Keep each package short enough for a fresh agent to pick up. Include what the listener should be able to do, what's out of scope, relevant files, acceptance criteria and how to verify them. Append the review findings, fixes, checks actually run, how to try the result and any remaining uncertainty to the same file.

Record the package's local branch and starting commit so a reviewer can find the full change. Agents may commit to that branch. Leave the merge into `main` for Jed to decide after trying the demo.

At the end of the milestone, replace the current status above with a short handoff. Include what was verified, Jed's feedback, any outstanding work and the next open question. Link to the relevant packages and [decisions](decisions.md) for detail.

## Product vision

Artists should be able to choose how to distribute their music and get paid without losing access to listeners. Listeners should be able to switch players without rebuilding their libraries or losing access to purchases. We want to learn how AT Protocol could let independent apps compete on listening, discovery and social features while artists and listeners retain control of their data.

This is a proof of concept. Prioritise a convincing demonstration and sound architecture over polish for everyday use. Make it clear which information comes from the listener, which comes from a catalogue and which choices belong to each application.

## Later experiments

- [Artist attribution and discovery](artist-attribution.md) could compare searching for publisher profiles with finding music by credit. Can a listener tell who made each claim?
- [Player experiments](player-experiments.md) include comparing local files with YouTube, album editions, track queues and matching. The order is open.
- A listener could ask an agent to save an album and see it in either player. Agree how to authorise and verify public changes before adding any write tools.
- After 005, compare a signed-out preview with full playback for a subscriber. Check what access the player needs.

## Deferred · A hosted personal library

[008](work-packages/008-hosting.md) covers hosted sign-in, live search and repository operations with the dedicated accounts. Broader account access remains separate.

1. **Before widening access**, check MusicBrainz identification expectations and revisit the [008A dependency assessment](work-packages/008a-hosting-review.md) against the versions then in use.
2. **Support other listeners.** Use the authenticated account’s DID throughout, including [publication](../../apps/player/library/publishSave.ts) and [write verification](../../apps/player/library/writeChecks.ts). Test switching accounts and ensure pending operations cannot affect another listener. Explain public visibility before the first save. Keep seed and migration scripts restricted to the test account.
3. **Verify the full journey.** From the deployed URL, sign in with another account, search, save a track, close the browser, return and find it, change its release and remove it. Check live artist and release searches and permissions too. Record what was verified against the live services.
