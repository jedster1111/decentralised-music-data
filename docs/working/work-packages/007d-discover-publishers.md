# 007D · Discover a publisher without a DID list

**Complete.** Local branch `codex/007d-discover-publishers` starts at `55913207a23898541e7b36cb3795711ee2f04e68` on [007C](007c-catalogue-api.md)'s `codex/007c-catalogue-api`. Follow the [007 orchestration guide](007-catalogue.md#how-to-orchestrate-one-package). Allow 30 seconds for the initial discovery trial.

**Question.** Can a publisher appear in search simply by maintaining a music profile in their own repository?

## Scope

Try Tap's [signal collection and record filters](https://github.com/bluesky-social/indigo/blob/main/cmd/tap/README.md#network-boundary-modes) with the current [catalogue collections](../../lexicons.md#artist-catalogue).

```env
TAP_SIGNAL_COLLECTION=uk.co.jedthompson.music.catalogue.profile
TAP_COLLECTION_FILTERS=uk.co.jedthompson.music.catalogue.*
```

The signal selects repositories to inspect. Catalogue still has to check the profile key, name and record validity. Try listing valid, active publishers with a profile at `self`. Keep the experiment local and read-only for discovered accounts. Leave decisions about inclusion, moderation and records without profiles open.

## Demo and acceptance

1. Start with independent, empty Tap and Catalogue state. Show the configuration and evidence that there is no preloaded publisher, DID registration call or fallback to the known artist. Use the same API as 007C.
2. Search for “tide” until The Tide Tables appear or the agreed observation window ends. Record elapsed time, errors and resource usage. Compare the returned DID, releases and recording addresses with the explicit-DID run. Record an inconclusive result if discovery times out.
3. Check that a verified temporary edit and its restoration reach the API in discovery mode. Distinguish this evidence from discovery of a brand-new publisher, which needs a separate test.

**Reviewer challenge.** Check a clean start independently. Test a malformed profile, a non-`self` key, profile removal and an inactive account with offline events. A credit alone must never create a publisher. Check that the trial search rule can be changed without rewriting source records.

**Handoff.** Report which accounts the experiment could miss, particularly publishers with only explicit credits. Ask Jed whether a profile should be the entry condition. If discovery is impractical, [007E](007e-player-catalogue.md) can still use the configured publisher.

## Try it locally

For current instructions, [run Catalogue locally](../../running-catalogue.md). This experiment used Node 26, `npm ci` and Docker Desktop with Linux containers. Choose a **new Compose project and a new SQLite file** for each clean trial. Check that `docker volume ls` and the `.catalogue` directory contain neither name. Stop other Catalogue and Tap instances first.

```sh
docker compose -p music-trial -f compose.yaml -f compose.discovery.yaml up --wait
npm run catalogue -- discover .catalogue/trial.sqlite
```

In another terminal, choose the loopback address in the [007C HTTP walkthrough](../../../apps/catalogue/api.md#follow-a-release). Retry the search for up to 30 seconds. The release and recording can arrive separately. A timeout leaves discovery inconclusive. Stop Catalogue with Ctrl+C and stop Tap promptly to limit relay traffic.

```sh
docker compose -p music-trial -f compose.yaml -f compose.discovery.yaml down
```

The [override](../../../compose.discovery.yaml) selects repositories by profile collection. The [consumer](../../../apps/catalogue/tap.ts) uses only the event channel in `discover` mode. Avoid `start` and the observer on this volume because both explicitly register a publisher. Keep the volume with its matching SQLite file for restarts. Tap skips relay replay, so rebuild with a fresh pair if either copy is missing or a change may have happened while Tap was stopped.

## Live checks · 23 December 2026

**Clean start.** The Tap volume and SQLite file were both absent before startup. Tap enumerated one repository by profile collection, logged zero preloaded records and fetched the repository before Catalogue connected. No registration call or known publisher fallback ran. From starting Compose with the Catalogue CLI already built, the first successful “tide” search took **2.860 seconds**. Both releases and recordings were readable at 2.888 seconds. No Tap or API errors appeared.

The API returned The Tide Tables, `did:plc:ghxhnq7kuk2yazw23k3tnoau`. The [007C release and recording addresses](007c-catalogue-api.md#checkpoint--23-december-2026) matched exactly for *North Pier (Single)* → *Loud Bark* and *Windowlicker (005 test release)* → *Windowlicker*. The latter kept the Aphex Twin credit.

**Live update.** Artist verified the signed-in test publisher and the workstream lead checked each write on the PDS. The same running Catalogue process consumed Tap events and served the API. Polls of the *North Pier* release showed the same recording URI and [YouTube link](https://youtu.be/KTAQLbhdLYg) throughout.

| Title | Artist submit (UTC) | First API observation (UTC) | Recording CID |
| --- | --- | --- | --- |
| Loud Bark (007D) | 03:45:28.380 | 03:45:28.873 | `bafyreifchbhmbpblccgm3mnreaznnri7kpq6lm7r3eur5tsfnw7lgsyy54` |
| Loud Bark | 03:45:44.966 | 03:45:46.046 | `bafyreiefsmbablfmwaytnkmunfit7thesjaop3vbuf4zwpsthfa2vrvgv4` |

The original CID returned. Two Docker samples during this trial showed 10.46–10.98% CPU and 19.55–22.91 MiB for Tap. Received traffic rose from 6.39 MB to 106 MB by the restoration.

## Review and handoff

The [index](../../../apps/catalogue/index.ts) keeps account activity separately from source records. A SQLite view lists valid `self` profiles with a positive active identity event. Configured mode also accepts unknown activity for older copies. Both modes hide inactive profiles. A direct release lookup can still return tracks and explicit credits. The view is recreated on live startup so changing the trial rule leaves the source records intact.

The live edit trial used an initial build that keyed activity by DID. The final build keys activity by profile URI for direct lookup. The independent reviewer used a second fresh pair on this build. Search was empty at 2.569 seconds, found The Tide Tables at **2.710 seconds** and returned complete releases at 2.746 seconds. Searching for Aphex Twin returned no profile. All five records in both trials matched the configured copy by URI, CID and value after restoration. Serving the reviewer's index offline repeated the same lookup.

The reviewer found no blocker. Across 44 offline discovery events they checked invalid and non-`self` profiles, deletion, four inactive statuses, older deliveries, explicit credits and another DID. Spies confirmed only configured mode registered a DID. `npm run check` passed formatting, lint, TypeScript, all 260 tests and both frontend builds. The Catalogue CLI and observer built separately. All 19 Catalogue tests passed.

**For [007E](007e-player-catalogue.md).** Tap and Catalogue are stopped. Use the reviewer's retained pair for live updates. For offline browsing use `npm run catalogue -- serve .catalogue/discovery-review.sqlite` alone.

```sh
docker compose -p music-discovery-review -f compose.yaml -f compose.discovery.yaml up --wait
npm run catalogue -- discover .catalogue/discovery-review.sqlite
# After Ctrl+C
docker compose -p music-discovery-review -f compose.yaml -f compose.discovery.yaml down
```

**Question for Jed.** Should a profile be the entry condition for publisher search? This trial misses publishers with only explicit credits, invalid profiles or no active identity event in the index. We found an existing publisher. Discovering a publisher that creates its first profile while Tap is running remains untested.
