# Prototype decisions

These notes capture what we agreed and why. Decisions can change. When we revisit one, leave a short note explaining what changed our minds. Open questions and candidate technologies belong in the [prototype plan](implementation-plan.md).

For the current system, see [how the apps work](../architecture.md) and [how changes go live](../hosting.md). Earlier entries describe the choice at the time.

## Dependency maintenance

**Use Node 26 LTS and npm 12 locally and in CI.** Node 26 has a longer support window than Node 24 and passed the existing checks. Follow patch updates on the LTS line. Check npm packages and GitHub Actions weekly with Dependabot.

**Override minimatch only for `@ts-morph/common`.** The Lexicon generator still pulled in an affected version. Generation and the full checks passed with minimatch 11. Keep the current AT Protocol packages because forcing Zod 4 broke OAuth error handling. npm's proposed downgrade of `@atproto/lex` would also leave the browser OAuth dependency on Zod 3.

## Initial scope

**Focus on one listener managing their library.** Each save belongs to one listener. Two listeners can save the same artist independently and share a catalogue identifier. Keeping that distinction visible in the public records lets others build analysis tools without requiring us to run a network-wide index.

**Test the library on its own.** Start with the existing artist, release group and recording examples. Keeping playback, listening history and social features outside this experiment makes it easier to tell whether the saves alone describe the listener's library.

**Aim for a real AT Protocol repository.** Local examples are useful for development. We need an actual PDS to learn whether the intended access and record operations work in practice. Account, hosting and authentication details remain open.

**Include an independent reader.** A second client should be able to reconstruct the library from public records and the shared definitions alone. This gives us a way to detect dependencies on the original application's storage or behaviour.

## Local browser

**Start with a read-only view of the examples.** This lets us check what a listener can see from the saves alone before choosing account and hosting arrangements. The React and TypeScript browser uses Vite and generates types and validators from the existing Lexicons so the app and examples share one set of record definitions.

## Public repository experiment

**Read directly from the listener’s PDS.** This tests whether a browser can reconstruct one library without a project backend. Bluesky’s public resolver handles the initial handle lookup. A DID can be used independently of that resolver.

**Use Jed’s domain and a dedicated Bluesky test account.** Use `uk.co.jedthompson.music.library` for test records because Jed controls the domain. A separate account keeps public experiments away from personal saves. The namespace is for testing and changing it later would change the records’ AT URIs.

## After milestone 2

**Host the demo on GitHub Pages.** [Retired after the London cutover](work-packages/008g2-retire-pages.md#why-retire-it). The public repository qualifies for free static hosting. GitHub Actions can publish the same `dist/` that passed our checks on `main`. The custom domain keeps sign-in portable if we change hosts.

**Use `https://music.jedthompson.co.uk/` for hosted sign-in.** A subdomain Jed controls keeps the OAuth client ID and redirect stable if the static host changes. Generate the public metadata from the same permissions the browser requests. Keep local loopback sign-in separate so development sessions return to the local app.

**Prioritise library management before a second reader.** The browser recovered the published saves without the publishing tool running or access to its local keys. The two tools share code, so interoperability with a separate implementation remains open. We expect trying real saves, duplicate handling, corrections and removal to teach us more about the draft now. [Revisited after building the manager](#after-building-the-library-manager).

**Limit browser sign-in to the test account for 3A.** Check the returned DID to keep personal accounts out of the experiment. Public reads already work anonymously, so we only request `atproto`.

**Keep MusicBrainz traffic low during 3B.** Search only on explicit submission of a title and optional artist. A restricted Vite endpoint identifies the project to [MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting) and shares cached results and in-flight requests across tabs. It allows one upstream request at a time and waits two seconds after success. It never queues or automatically retries searches. Previews use the returned data locally.

**Try direct browser search for static hosting.** Running a proxy would add a service to maintain and concentrate listeners on one IP. Live searches now use the browser’s User-Agent, as in [ListenBrainz searches](https://github.com/metabrainz/listenbrainz-server/blob/1f124e79547772e53b22f02c644c11f2f8b8f337/frontend/js/src/utils/APIService.ts#L2373-L2405). MusicBrainz has not explicitly confirmed this approach for our app. Each tab caches results in memory. Web Locks coordinate requests across tabs and local storage shares only cooldown and backoff timing. Without those facilities, each tab still limits its own requests. Recording mode keeps the identifying User-Agent on the development server.

**Use local MusicBrainz samples by default during development.** Repeated HTTP 503s blocked browser testing. Search bundled and recorded responses by partial title or artist at the Vite boundary so we can vary queries while exercising the browser's parsing and ranking. Keep live search and response capture explicit. The listener's repository stays live.

**Back off after consecutive failures.** A fixed minute made transient failures frustrating. Wait 5, 10, 20, 40 and then 60 seconds, honouring longer Retry-After values. Only a successful upstream response resets the sequence. The button counts down until a manual retry is possible.

**Try official releases for 3B search.** The intended Radiohead recording appeared 22nd among equally scored matches. Request up to 25 recordings with at least one official release in one search to reduce bootleg-only matches while retaining MusicBrainz ordering. This filter applies only to discovery. The library can still represent any recording.

**Compare local ranking with MusicBrainz order.** Official filtering still put a music video first and the 2007 album recording tenth for Radiohead’s *Nude*. Let listeners switch between a suggested order and the original response without hiding candidates or making another request. Ranking applies only to the returned page and adds nothing to the shared record.

**Rank up to 100 recordings and show ten at a time.** The 25-result limit excluded the Pixies album recording entirely. A larger response costs more bandwidth but avoids extra requests for each page. Ignore punctuation when comparing titles because the missing question mark in *Where Is My Mind?* gave an unrelated live version priority. Keep the catalogue spelling in previews.

**Show recording membership before offering a save.** A listener should see **In library** for a known recording. Read the signed-in account’s recordings once per search and match exact MusicBrainz recording IDs across all results. Check again on preparation because another app can add a save while results are open. An incomplete read cannot establish absence.

**Pause the save for review in 3B.** Treat **Prepare save** as the listener’s save action. Generate the TID and date together after a successful check so Jed can inspect the proposed address and record. Keep this unpublished draft in memory only. The date reflects the listener’s choice even if publication comes later.

**Use artist, release and track for the library.** We renamed the local `releaseGroup` and `recording` collections before implementing browser writes. Release covers singles and EPs as well as albums. Track distinguishes a particular performance from other versions of the same song. These names describe the listener’s choices independently of the catalogue. MusicBrainz references still identify release groups and recordings. The new collection names change AT URIs and the requested creation scope. Public records require a separate migration.

**Keep ordered artist credits on tracks and releases.** Replace the display string with optional `artistCredits` so a reader can distinguish two collaborators from one act with punctuation in its name. Preserve the credited name, joining text and known artist references across catalogues. This lets a reader display and search credits offline without requiring separate artist saves. We leave roles unspecified because joining text alone is ambiguous.

**Store catalogue IDs as domain-prefixed strings.** Use `catalogueIds` on library items and individual artist credits. A domain avoids a shared abbreviation registry and reduces repetition compared with separate catalogue and ID fields. Split at the first colon so other catalogues can use IDs containing colons. Match on the complete string within each collection.

**Keep one optional release on a track.** The listener can recognise the recording offline using its duration, version and chosen release. Saving the same recording from a second release would otherwise duplicate the track or leave players guessing which release to show. The track’s identity stays independent of this choice. Keep only the release title and known catalogue IDs so the track remains useful even without an explicit release save.

**Move the original test saves together.** Keep exactly four public saves so readers that know both collection names won't count three items twice. Update Radiohead in place and reuse the other keys across the collection rename. Their AT URIs change even though the keys stay the same. Submit the creates, update and deletes together against the observed repository commit to avoid overwriting intervening changes.

**Review before publishing a browser save.** Keep preparation separate from **Publish publicly** so Jed can inspect the exact public address, date and contents. Recheck recording membership after review and read the address back publicly because a lost response alone cannot tell us whether the write succeeded.

**Add a track in one click.** After verifying the first public browser write, Jed chose to remove the review step. Mistakes on the dedicated test account are manageable. Keep preview optional, explain that saves are public and run the duplicate check and readback automatically. An uncertain save still needs an explicit retry with its original key and date.

**Separate browsing from write verification.** Browsing and search membership share a replaceable reader so the UI can work with different sources of saved records. Publishing always checks the PDS directly for duplicates and reads the saved address back there. An index that lags behind the repository could miss a recent save or make a successful write look uncertain.

**Try release changes as the first track edit.** Switching *Nude* from the album to the single tests whether we can keep the same save and recording while changing one association. Use the selected save’s address and CID because two independent saves can match the same recording. Build the edit from the current public record so catalogue search results cannot replace unrelated listener data.

**Confirm track removal in the library.** A listener can remove an unmatched track or just one of two saves of the same recording. Ask for confirmation inside the expanded save because adding the track again gives it a new address and date. Keep the save visible for review without opening a dialog.

**Try one shared library for the signed-in listener.** Search and browsing both need the latest tracks after a save, edit or removal. Keep one in-memory track collection and coordinate writes there so neither feature has to notify the other. Keep reads lazy and refresh on each search so changes made elsewhere can show up. Public browsing remains independent for other accounts. Every write still checks the repository directly.

**Manage releases independently of tracks.** A listener can keep an album without saving every track, and keep a track after removing the album. Search for release groups across editions and check only top-level IDs in the release collection. Share the duplicate check, retry and removal rules with tracks. Request creation and deletion for releases because the only edit we support changes the release associated with a track.

**Manage artists independently of credits.** Search MusicBrainz artists by name and match only top-level IDs in the artist collection. A listener can keep a collaboration without saving every credited artist. Sharing the same collection reads and writes as releases keeps membership and removal consistent while preserving the credits on other saves.

**Show only the signed-in listener’s library.** [Player later restored signed-out browsing](#player-and-artist). Once all three collections could be managed, keeping a second account open made it harder to tell whose saves a search or change affected. Load the session’s DID automatically and close the library and search on sign-out. This ends anonymous browsing in the app. The repository stays public. Keep the example saves for documentation, tests and seeding, and use the main catalogue preview in place of the temporary review page.

**Use one in-memory library for browsing and search.** Reading a collection on every search meant coordinating two sets of reads with writes. Now sign-in and manual refresh load all saves. Changes from elsewhere can be missing until refresh. Pause writes during a refresh and keep the direct repository checks around every change. A verified read updates the affected collection in memory. The session provides identity, permissions and authenticated requests. Library code decides which records to write.

## After building the library manager

**Try a separate read-only player before widening access to the manager.** The manager can now work with all three kinds of save. A player gives us a practical way to test whether another app can reconstruct the library and find music to play. Starting with the existing public test account lets us try this without completing hosted sign-in or publishing more records.

**Include a second playback source in the portability experiment.** A YouTube player alone could hide assumptions about how a catalogue entry maps to something playable. Comparing two apps against the same library will help us see what metadata each needs and which matching decisions depend on the provider.

**Keep independently buildable apps in one repository.** The manager, MCP server and players share the Lexicon definitions and can consult the same documentation and examples. Each app implements its own reader and library behaviour. This lets us test whether the public contract is sufficient while keeping the experiments easy to coordinate.

**Build the read-only MCP server before the players.** A listener and a developer can use the same tool to inspect public saves without operating the manager. Building it first gives us an independent way to check each player's interpretation of the library. Public reads let us test this without granting write access.

**Use one orchestrator chat per milestone.** A fresh chat at each milestone limits how much old discussion carries into the next one. Jed steers the product and agrees the scope of each assignment. The orchestrator coordinates implementation and independent review. Keeping briefs and results together in local Markdown files lets the next chat pick up the work without needing the full conversation or a separate issue tracker.

**Use one local feature branch per work package.** The original agreement allowed commits on the assigned branch so Jed could try the work before deciding what to merge. We kept work local until Jed asked to publish it.

**Review before committing.** Jed prefers to inspect the working tree and resolve feedback before committing. Clear approval of the finished work covers committing and merging it. Carry unfinished work into the next chat so reviewed changes reach `main`. Prefer linear history. The [onboarding update](work-packages/documentation.md#agent-onboarding) demonstrated that a temporary branch can run the required checks before a fast-forward push.

## Read-only Music Library MCP server

**Limit the first MCP tool to the dedicated test account.** Jed chose to keep the experiment focused on whether another app can reconstruct the library. Resolving one known public account lets us test the real lookup and record reads while limiting which network destinations the local server will contact. Supporting other listeners would require deciding how to handle unfamiliar identity and hosting services.

## Independent YouTube player

**Discover a video when the listener chooses a track.** Jed wanted to try a new save without a developer hand-picking a video first. A [MusicBrainz recording relationship](https://musicbrainz.org/relationships/recording-url) gives us a candidate associated with that particular recording. Loading the library from saves alone keeps it useful when MusicBrainz is busy and avoids one request per save at startup.

**Let the listener supply alternatives.** MusicBrainz linked to YouTube for *Nude* but had no YouTube link for *Under Pressure* when we checked. Open a prefilled search on YouTube and accept a pasted link. This avoids spending [YouTube search quota](https://developers.google.com/youtube/data/determine_quota_cost) and leaves the listener in control when a title could refer to several performances.

**Remember a choice in this browser per save AT URI.** A listener might prefer the *From the Basement* performance of *Nude* in this player while keeping the studio recording in their library. This allows a different player to make its own choice. Keep the preference separate from cached catalogue results so a lookup cannot overwrite it. Local choices do not travel to another browser.

## Artist-led distribution

**Investigate ATProto-native distribution before building another player.** Side A recovered the library but several recordings couldn't play in the embed. Jed wants smaller artists to choose how they get paid while listeners can hear their music in the player they already use. Evaluate existing projects by what artists and listeners can retain and use independently if a service closes. An open API alone doesn't establish that control.

## Artist catalogue design

**Let the artist declare availability in their own repository.** An artist should be able to describe a recording and point listeners to a source even if that provider never adopts ATProto. Keep audio hosting separate so the artist can change providers without having to move the catalogue.

**Leave playback authorisation with the source.** A player can use a listener's account information or purchase evidence to choose where to try. Only the source can say whether it will serve the audio now. This lets providers use their own access mechanisms without requiring every player to consult the listener's PDS for permission.

**Use separate recordings when releases offer different versions to hear.** The artist can make small corrections in place. If they give an anniversary edition its own master while keeping the original on the album, each master gets its own recording. A listener can then tell which version they're saving wherever it appears. We accept that [one MusicBrainz recording ID can cover both](artist-catalogue.md#matching-across-catalogues).

**Treat each edition as a separate release in the artist's catalogue.** Each release lists its recordings in order and can reuse recordings from other releases. A player can reconstruct [either edition of *Low Water*](artist-catalogue.md#each-edition-has-its-own-running-order) independently. Leaving album grouping to applications keeps the artist's publishing task simple. The listener's release save still covers editions collectively.

**Use one DID per independently managed artist identity.** A solo artist can use an existing account. A band has its own DID so its catalogue can stay at the same address as members change. How people manage that account is outside 004A.

**Credit collaborators even if they have no ATProto account.** The publisher can give a credited name and optionally link an artist's DID, external catalogue IDs or both. This lets [The Tide Tables credit Kai](artist-catalogue.md#who-performed-on-the-crossing) without creating an account for Kai or speaking on Kai's behalf.

**Keep the artist's source list on the recording for the first design.** One read gives an independent player the recording and [the sources the artist declares](artist-catalogue.md#where-can-i-hear-north-pier). Withdrawing the last source leaves the recording intact. We accept that editing the list changes the record CID even when the audio stays the same.

**Use the recording's DID-based AT URI in release tracklists.** The artist can correct a title or change distributors once and [every release that refers to that recording](artist-catalogue.md#how-releases-follow-a-recording) follows the update. We deliberately leave the record CID out of the reference. The trade-off is that the tracklist alone can't verify the version published on release day.

**Give clients stable references to provider items.** The artist supplies [enough information to find the same recording on each service](artist-catalogue.md#what-makes-a-useful-reference) in a later session. Clients decide which actions they support. Leaving actions and artist preferences out of the first design lets new clients make use of existing references without asking the band to update its catalogue.

**Let listeners identify an artist's recording directly.** A listener should be able to [save *North Pier*](artist-catalogue.md#how-a-listener-can-save-north-pier-directly) by the band's recording AT URI even if no third-party catalogue lists it. Another player can then find the band's current sources after a distributor change.

**Keep recording identifiers together in the next library experiment.** Jed agreed to try [DID-based recording AT URIs in a track's `catalogueIds`](artist-catalogue.md#one-list-of-recording-identifiers) alongside domain-prefixed IDs for the same recording. This keeps one place to match identifiers and lets players consult the artist's catalogue regardless of list order. Update and test readers before enabling writes because [current readers skip the whole save](work-packages/004a-artist-catalogue.md#listener-reference-check).

**Test the distributor change from the listener's side first.** In [004B](work-packages/004b-distributor-change.md), use local audio and simulated distributors so we can retire the original source and hear whether the same save still works. This tests the value of the artist's recording reference before we change three existing readers or build publishing tools.

**Contact the simulated distributor on each new play.** In [004B's browser test](work-packages/004b-distributor-change.md#checks-and-fixes), buffered audio kept playing through a simulated outage even with `Cache-Control: no-store`. The demo adds a unique query to each new media request so we can observe a retirement or failure. Pause and resume keep the same audio. The band's provider reference stays stable and the listener's save contains no playback URL.

**Try the recording reference in all three existing readers offline.** [004B](work-packages/004b-distributor-change.md#browser-checks) showed that a confirmed reference let a player find the replacement distributor. Jed chose [004C](work-packages/004c-reader-interoperability.md) to check whether the manager, MCP server and Side A can keep that same save visible. Simulated responses let us compare them without publishing a save that current clients would skip.

**Keep the 004C reader trial separate from writes.** The manager uses repository reads to check duplicates and verify changes. A mixed save must count for membership, but letting the same parser authorise a change could publish an experimental reference or remove its save. The [manager checks](work-packages/004c-reader-interoperability.md#independent-review-and-checks) keep preparation, retries, edits and removal on the existing format while allowing inspection of the recording address.

**Design for the best record structure during the prototype.** Jed confirmed after [004C](work-packages/004c-reader-interoperability.md#what-survived) that we control all the pre-release clients. We can update them together. When preparing 005, Jed clarified that breaking changes are fine and we can skip migration of prototype data. Independent clients still need to agree on what the same save means.

**Try the full journey without MusicBrainz.** [004B](work-packages/004b-distributor-change.md) started with a fixed save. [004C](work-packages/004c-reader-interoperability.md) tested readers with simulated responses. Jed chose [004D](work-packages/004d-save-and-play.md) to find out whether an independent player can use a save created by the manager from the artist's own catalogue. Keeping publication, writes and playback local lets us test the record structure before publishing anything.

**Give the local manager its own entry point.** The [004D demo](work-packages/004d-save-and-play.md#where-the-data-comes-from) uses the manager's record reader, display and membership index. It can write experimental recording references only to a simulated repository that lives for the server session. This lets a fresh player read the listener's actual choice while the public manager keeps its existing write checks. Restarting the server gives us an empty library for the next run.

**Focus 005 on streaming links.** Jed wants to test whether a player can use a link supplied by the artist. We set aside the initial plan to store audio on the artist's PDS because uploading and serving files would distract from that question. Apple Music is the first service to try in [005](work-packages/005-public-records.md).

**Try Apple's embedded player with Windowlicker.** Jed chose the [Apple Music embed](https://artists.apple.com/support/1117-apple-music-marketing-tools) for 005. A signed-out preview lets us test playback without setting up MusicKit. The listener already has a MusicBrainz save of this song, so we can check that the new save stays distinct by its recording address.

**Use the dedicated test accounts freely within the agreed experiment.** During 005 Jed approved the two catalogue records and the new listener save. We own the test data and know of no outside consumers. Correcting a record is cheap at this stage. Keep the account check and readback, use the normal one-click save and avoid extra approval steps for routine changes. Revisit this when others rely on the records.

**Use the artist's recording AT URI in a track's `catalogueIds`.** The manager, Side A and MCP could all read the same identifier. In [005](work-packages/005-public-records.md#live-verification), matching that address kept two *Windowlicker* saves distinct. The listener keeps the title, credits and release for display. The artist can change the song link in one place.

**Default to the artist profile in the catalogue.** Jed pointed out that repeating an artist's name on every recording is unnecessary. The [profile](../lexicons.md#where-the-credit-comes-from) supplies the current name unless a recording or release has an explicit credit. Each override stands on its own so a guest can appear on one track. Keep the resolved name on the listener's save so a rename or an unavailable catalogue leaves their library readable.

## Player and Artist

**Group the frontends by who uses them.** After [005](work-packages/005-public-records.md) demonstrated that an independent player could follow a public save, Jed wanted to manage and play music in a single listener app. [Player](../../apps/player/) uses one library for both and keeps listening available while signed out. [Artist](../../apps/artist/) manages the publisher’s profile and recordings. Separate origins, builds, account checks and permissions keep their writes apart. The browser apps share catalogue reads and generated bindings. MCP still tests the public library independently.

**Read singles from the publisher’s repository.** Jed wanted to publish new one-track singles and find them in Player. [006](work-packages/006-player-artist.md) creates the recording and release together, reuses their addresses for retries and reads both back. Keep the recording address on a title or link edit so saved tracks and releases follow the change. The release has its own title, and listener saves retain their display details.

## Independent music catalogue

**Make Catalogue usable by other clients.** Jed wants an independent service where Player and other apps can look up ATProto artists and their releases. A developer should be able to use the catalogue without running Player or signing into a listener account. This lets us replace the catalogue and the player independently while artists keep publishing in their own repositories.

**Try plain HTTP and JSON in 007.** Jed left the query interface to the workstream lead. We can try `GET /artists?q=tide` with an ordinary HTTP client and refine the response while building Player. Lexicon-defined XRPC would give independent clients a machine-readable contract, at the cost of maintaining query schemas while we learn which fields clients need. The public music records keep their existing Lexicons.

**Rebuild Catalogue and Tap together.** [007A](work-packages/007a-observe-tap.md#review-and-handoff) showed that a restart could redeliver events or return an empty queue. Keep a separate SQLite index for local reads and pair it with one Tap volume for replay protection. [007B](work-packages/007b-catalogue-index.md#rebuild) recovered the current records with a fresh pair, leaving the first copy available for comparison.

**Keep discovery separate from publisher search.** [007D](work-packages/007d-discover-publishers.md) used a profile record to find repositories through Tap. The index then checked the profile key, name and account activity before listing an artist. A separate listing rule lets us change who appears in search without editing the publisher's records. An explicit credit such as Aphex Twin tells us whom the publisher credits. It gives us no evidence of a profile for that performer.

**Use Catalogue for optional browsing in Player.** The index can lag behind an edit. Player checks the listener's repository for saves and looks up the publisher's recording directly for playback. In the [007E outage trial](work-packages/007e-player-catalogue.md#catalogue-outage), a save still led to the new link with Catalogue stopped. Keeping MusicBrainz search in Player also let us use it during the outage.

**Keep the publisher distinct from the credited artist.** The Tide Tables published the *Windowlicker* test records and credited Aphex Twin. The credit alone cannot establish the artist's endorsement. Even a matching profile and credit can come from the same impersonator. Jed agreed to [defer any decision about verifying authorship](artist-attribution.md).

## Hosting the prototype

**Plan one managed DigitalOcean Kubernetes cluster for Player, Artist and Catalogue.** Jed wants one way to operate the growing set of services and chose Terraform to describe the infrastructure. This revisits [GitHub Pages](#after-milestone-2) for Player. Keeping the same public address lets us move the site without changing its OAuth client ID. Pages served Player when we made this plan. Hosting both apps on the cluster means cluster downtime can also interrupt new page loads.

**Aim for about $25 per month.** Start with one small worker for the [London cluster](work-packages/008-hosting.md#what-it-would-cost). Jed is comfortable going up to $40 if measurements justify it. The early demo can tolerate maintenance interruptions. More workers alone would leave Catalogue dependent on a single SQLite writer.

**Offer public browsing with continuous discovery.** Visitors should be able to browse both apps and use the read API. Keep Tap private and follow live profile discovery as in [007D](work-packages/007d-discover-publishers.md) so an artist's edits can appear without a manual refresh of the index. Keep app writes restricted to the two test accounts while we verify hosted sign-in and recovery.

**Publish approved app images publicly on GitHub Container Registry.** The source is public, [public packages are free](https://docs.github.com/en/billing/concepts/product-billing/github-packages) and Kubernetes can [pull them anonymously](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry). This avoids maintaining a registry credential in the cluster. The [release plan](work-packages/008-hosting.md#how-images-reach-the-cluster) keeps live data and secrets out of the images.

**Keep checks automatic and make Pages deployment manual in 008C.** [The merged workflows](work-packages/008c-private-cluster.md#verification-after-merge) require a separate manual dispatch and approval to deploy Player. Automatic checks and a manual Check both preserved the existing site.

**Try reversible changes directly during early prototyping.** Jed confirmed that nobody depends on Player yet. Temporary downtime is acceptable. Within the agreed budget and scope, run the real experiment, check the result and rebuild disposable resources if needed. Keep [credentials, private data and shared infrastructure protected](../../AGENTS.md#risk-during-early-prototyping) and check for residual charges. This lets us test the storage controls during the first cluster deployment.

**Review the plan in GitHub.** Keep the saved plan in private Spaces storage and verify its digest before apply. The public summary shows proposed changes. Only the protected GitHub jobs need access to the plan and encrypted state.

**Use the Terraform CLI directly.** [The first apply](work-packages/008c-private-cluster.md#terraform-cli) left a network and saved state. Our wrapper hid the error and refused to plan against existing state. Terraform already refreshes state and plans the outstanding changes. Use GitHub for concurrency and approvals, Terraform for locking and the same workflow for initial creation and retries. The dedicated resources are replaceable.

**Let Jed approve his own deployments.** As the sole maintainer, Jed wants an explicit approval without needing a second account. The [008C GitHub controls](work-packages/008c-private-cluster.md#github-protections-in-place) require both CI jobs on the default branch, limit deployments to `main` and require Jed to approve each protected job. Administrators cannot bypass approval. Independent review remains part of each package.

**Deploy workloads from an approved workstation.** [008G1 automated routine app releases](work-packages/008g1-app-delivery.md#what-a-merge-means). Jed chose an operator using kubectl and Kustomize through the control plane firewall. This keeps Kubernetes credentials out of GitHub and avoids another controller on the small worker. Terraform still runs remotely for infrastructure changes.

**Pause HCP Terraform and explore GitHub Actions with DigitalOcean Spaces.** Jed raised [HashiCorp’s December CI incident](work-packages/008c-private-cluster.md#github-protections-in-place) after initially choosing to try Free. The [alternative](work-packages/008c-spaces.md) keeps Terraform off the workstation and separates permission to plan from permission to apply. We still depend on the Terraform CLI and take responsibility for private storage, locking and recovery. A new Spaces subscription adds $5/month. Check these controls during the first deployment.

**Run Catalogue and Tap on the London (LON1) cluster.** Keep the `music-data` cluster running between packages. It hosts the services we are building. Start small and measure actual capacity before resizing. Follow official Tap releases. Jed prefers upstream maintenance and accepts the [specific Go TLS connection stall risk](work-packages/008b-catalogue-runtime.md#tap-image-checks) for live use including hosting. This supersedes the earlier hold for that issue alone. Keep Tap isolated, monitor cursor progress and recovery, and rescan official updates. Other risks still need separate assessment.

**Defer the visibility change and block public release until decided.** [008A](work-packages/008a-hosting-review.md) found that profiles disappear from discovery on inactivity, yet a release link can still expose that publisher’s music. A track can also point to another publisher’s recording. Jed wants to keep current behaviour locally and on the private cluster and decide both cases before opening Catalogue to visitors.

**Require active publishers for discovery reads in [008E](work-packages/008e-public-catalogue.md).** This resolves the deferral above. Following [AT Protocol account guidance](https://atproto.com/specs/account), check the owner of the release and each recording separately. A hidden release gives 404. Keep the active publisher's track position and reference but return no recording details when its owner is unknown or inactive. An active owner need not publish a profile. Remove deleted accounts' indexed records so reactivation alone cannot restore them.

**Skip the separate [008D](work-packages/008d-live-discovery.md) trial.** The prototype can tolerate interruptions. An hour on the private pair would tell us little about the public apps' usage. Missed-edit recovery remains an open risk.

**Share the public Catalogue request allowance.** One Traefik instance allows a burst of 12 reads across the three routes and replenishes one every five seconds. This bounds total work without trusting forwarded addresses. A busy visitor can briefly throttle everyone. Tap and playback run independently.

**Proceed with the [008E public demo](work-packages/008e-public-catalogue.md) and leave it running within $40/month.** Jed approved the regional load balancer and certificate volume because the same edge can serve the apps later. Fixed hosting rises to about $30/month before usage and tax. Request limits and spend alerts cannot cap the bill.

**Build both apps in [008F](work-packages/008f-hosted-apps.md) and issue Player's certificate at cutover.** Use `artist.jedthompson.co.uk` for Artist and keep Player's existing identity. Jed accepts a short interruption while the shared edge completes HTTP-01. That avoids extra DNS credentials and a separate certificate rehearsal.

**Publish both images and deploy Artist first.** Keep Player on Pages until the real switch. The [London worker](work-packages/008f-hosted-apps.md#public-rollout) had only 8m of CPU requests left, despite ample memory. Reduce the edge request from 50m to 25m and keep its 300m limit. This fits Artist on the same worker. Under contention the edge has a smaller CPU share.

**Move Player directly and verify the real journey.** Jed approved the [008G cutover](work-packages/008g-player-cutover.md) at the existing OAuth origin. There was no previous Player image on the cluster and nobody depends on uptime. Keep the old DNS value and fix problems in place. Focus [008H](work-packages/008h-hosted-demo.md) on following an edited link from the same save. Check actual usage against the $40 ceiling separately. The outage drill and full day of sampling would delay the demo without changing that decision.

**Make a checked merge the release decision for apps.** Jed chose [008G1](work-packages/008g1-app-delivery.md) before the hosted demo. Once enabled, changes to Player, Artist and Catalogue code and Kubernetes app configuration will deploy automatically when the checks on `main` pass. This replaces the separate publication approval and workstation rollout for routine releases. Jed still decides what merges. Keep Terraform changes under their existing approvals.

**Use Flux for the three app Deployments.** Jed prefers a standard tool even if we need to free CPU on the London worker. Flux can fetch releases from inside the cluster, keeping its API firewall in place and cluster credentials out of Actions. Release only affected apps, including those that share a changed input, so a Player edit leaves discovery running. Automate app settings and leave networking and storage with the operator.

**Retire [GitHub Pages](work-packages/008g2-retire-pages.md#retirement-verified) after verifying automatic Player delivery.** Jed accepted losing the backup host during cluster outages. The fallback required DNS changes and served a different catalogue experience. Once London delivered a checked Player change, Jed approved removing the workflow, domain binding and site so we have one release path to maintain.

**Fit Flux on the existing London worker.** In [008G1](work-packages/008g1-app-delivery.md#london-preparation-and-review--23-december-2026), Catalogue used under 1m CPU in the initial sample. Jed accepted reducing its request to 20m while keeping the 300m limit. This gives it less CPU under contention and makes room for two 15m controllers without resizing. Keep controller watches in `flux-system` and use a separate identity for each app. The three identities need to list Pods and ReplicaSets in `music-data` for readiness. Keep pod specifications free of credentials.

**Close [008](work-packages/008-hosting.md#what-we-verified) on public hosting and automatic delivery.** All three services are public, and a checked merge updated Player without a workstation rollout or a restart of discovery. We can close hosting while leaving [008H](work-packages/008h-hosted-demo.md) as a separate question. We have yet to show that a new save in hosted Player follows an edit made in hosted Artist. Keep writes restricted to the two test accounts.
