# Music library prototype

## Active · 008 · Host the prototype

**[008E · Public Catalogue](work-packages/008e-public-catalogue.md)** is active on local `codex/008e-public-catalogue` from `e6b99ca`. Can another client find The Tide Tables and open *North Pier (Single)* over HTTPS? The [reduced checks](work-packages/008e-public-catalogue.md#checks-that-change-the-launch-decision) focus on disclosure, the public route and cost. Keep Player on Pages. Revisit application deployment through GitHub Actions separately.

**[008C · Private demo verified](work-packages/008c-private-cluster.md#private-rollout-and-handoff).** Branch `codex/008c-private-rollout` starts at `2f6e727`. The [running private demo](../../hosting/kubernetes/README.md#reconnect-to-the-running-demo) returned *North Pier (Single)* before and after replacing each writer. The recording URI, CID and full value matched the publisher. [008A](work-packages/008a-hosting-review.md#independent-review-and-handoff) and [008B](work-packages/008b-catalogue-runtime.md#review-and-handoff) are complete.

**Player stayed live.** Both jobs passed on the [main push](https://github.com/jedster1111/decentralised-music-data/actions/runs/51352111229) and a [manual Check](https://github.com/jedster1111/decentralised-music-data/actions/runs/51352425234). The deployment and all [five Player and OAuth files](work-packages/008c-private-cluster.md#draft-pr-and-player-baseline) matched the pre-merge baseline after each run. GitHub validated both Terraform modules without a backend.

**[GitHub protections are in place](work-packages/008c-private-cluster.md#github-protections-in-place).** Both CI checks are required on the default branch. Only `main` can deploy. Jed can approve his own runs in all four environments. The [deliberate rejection](https://github.com/jedster1111/decentralised-music-data/actions/runs/51353087581) stopped the Spaces plan before any steps ran. The red run is expected.

**[Catalogue is published](work-packages/008c-private-cluster.md#published-catalogue-image).** GitHub showed public access immediately after push, before the planned private verification. The tested image ID and registry config matched, the anonymous pull and isolated runtime checks passed and the [operator pin](../../hosting/kubernetes/release.json) uses the registry manifest. Catalogue, Tap and the proxy are running privately on their pinned digests.

**[London cluster is running](work-packages/008c-private-cluster.md#run-8--london-cluster).** One small worker runs in the dedicated VPC with the control plane restricted to one operator address. Creation succeeded with a fresh apply token that added `tag:create`. The old token was revoked.

**[London storage and credentials](work-packages/008c-private-cluster.md#london-setup-verification).** Both private, versioned buckets share a $5/month subscription. Both are in **Decentralised Music Data** with the $12/month `music-data` cluster. Keep it running. Pair `music-data-01` uses two retained volumes totalling 9 GiB. Estimate $17.90/month before tax and usage. The [later public setup](work-packages/008-hosting.md#what-it-would-cost) would be about $30/month. Hold the larger $42 option.

**[008D · Skipped](work-packages/008d-live-discovery.md).** Missed edits, withdrawals during an interruption and fresh-pair recovery remain unverified. Check real usage in [008H](work-packages/008h-hosted-demo.md) and track the incremental budget separately from [team product alerts](work-packages/008c-spaces.md#read-only-check-on-23-december). [Jed accepted one Tap availability risk](decisions.md#hosting-the-prototype). Use the [attended watcher](../../hosting/kubernetes/README.md#reconnect-to-the-running-demo). One retained profile in 008C. The 513th stops every name search.

**Before public hosting.** [008](work-packages/008-hosting.md) keeps Player on Pages while Catalogue is private. Deployment is now manual. Verify remote state protections and use the approved operator workstation for cluster changes. The private API still returns inactive publishers’ recordings by link. [Jed deferred the visibility decision](decisions.md#hosting-the-prototype) and blocked public release until it is resolved.

Jed chose [managed Kubernetes and Terraform](decisions.md#hosting-the-prototype) for all three services. Keep Tap private and continuously discovering publishers. Anyone can browse. Writes through the apps stay with the two test accounts. Aim for about $25 per month and justify any increase up to $40 with measurements.

## Handoff · 007 · Independent music catalogue

All five [007 packages](work-packages/007-catalogue.md) are complete. Each had a package lead, an implementer and a separate reviewer. The local branches build on one another from `1e731d5` through `codex/007a-observe-tap` to `codex/007e-player-catalogue`. The last branch starts at `6872949` and contains the full workstream. Jed decides whether to merge.

**Try the saved single.** Open [Player with Catalogue](http://127.0.0.1:5174/?catalogue), choose **Open public library** if prompted and search **Artist catalogue** for “tide”. Choose **The Tide Tables** and open *Loud Bark (007 test single)*. The recording now says *Loud Bark (007 link test)* and shows **In library**. Choose **Listen** on the saved *Loud Bark (007 test)* to follow the artist's new link. Another client can start with [artist search](http://127.0.0.1:8787/artists?q=tide) and [follow the release over HTTP](../catalogue-api.md).

**Restart locally.** Run `npm run dev` and `npm run catalogue -- serve .catalogue/discovery-review.sqlite` in separate terminals. This copy includes the published test single. Tap is stopped to save bandwidth. To follow new edits, stop the read-only server and start the [matching Tap volume and index](work-packages/007d-discover-publishers.md#review-and-handoff). For a new installation, [build a fresh pair](../../README.md#discover-an-artist-through-catalogue).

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

**Try it.** Run `npm run dev` at the root. [Player](http://127.0.0.1:5174/) combines listening with library management. [Artist](http://127.0.0.1:5180/) edits the public profile, publishes singles and updates recording titles and links. Follow the [walkthrough](../../README.md#publish-a-single-and-save-it) with the two test accounts. The [Lexicons](../lexicons.md#current-app-support) are unchanged.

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

Use one orchestrator chat per milestone. Link each local Markdown work package here and show which one is active. Once Jed approves a package, the orchestrator delegates implementation or research, arranges independent review and follows up on findings. Bring Jed the demo or research assessment and raise consequential choices as they arise.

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
