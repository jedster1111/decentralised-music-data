# 007B · Keep a rebuildable copy of the music records

**Verified.** Local branch `codex/007b-catalogue-index` starts at `93a5139d2e4e9db8bb5a7df20ec71c88529bdbd6` on [007A](007a-observe-tap.md)'s `codex/007a-observe-tap`. See the [007 orchestration guide](007-catalogue.md#how-to-orchestrate-one-package).

**Question.** Can Catalogue recover the publisher's current records without duplicates or a dependency on either frontend?

## Scope

Extend the consumer into a standalone Catalogue process. Try SQLite with a separate file from Tap. Store valid [catalogue records](../../lexicons.md#artist-catalogue) by full AT URI, retaining their CID and value. Use the generated validators and [recording address rules](../../../shared/identifiers.ts). Keep a way to inspect one record and list indexed addresses locally. Defer HTTP, search and Player.

## Demo and acceptance

1. With the explicit test DID, index the real profile, releases and recordings. Compare the URI and CID sets with current direct reads for all three collections. Restart Catalogue and show the same records once each.
2. Stop only Catalogue. Leave Tap running. Make and verify a temporary edit in Artist. Restart Catalogue and observe the changed CID. Restore the original value and verify the index catches up.
3. Rebuild into fresh local files, including fresh Tap state or an explicitly verified backfill procedure. Compare the resulting records with the PDS again. Keep the previous files for comparison. Acknowledged events may no longer be available from an existing Tap instance.

**Reviewer challenge.** Test redelivery, a failed database write, a deletion, an invalid replacement and a release arriving before its recording. Persist changes before acknowledging events. Verify one bad record cannot stall unrelated records or leave an invalidated version appearing current. Use focused offline tests for failure cases alongside the live demo.

**Handoff.** Document restart and rebuild separately. State which process was offline in each test and what remains unknown about a full outage. Show Jed how to inspect one recording before [007C](007c-catalogue-api.md).

## Try it locally

Use Node 26 and Docker Desktop with Linux containers. From the repository root, run `npm ci` once. No frontend or sign-in is needed for indexing. Keep **one Catalogue file paired with one Tap volume**. Use a new pair of names for a first run. Never run the [observer](007a-observe-tap.md#try-it-locally) against the same Tap instance because it can take and acknowledge events meant for Catalogue.

```sh
docker compose -p catalogue-first up --wait
npm run catalogue -- start .catalogue/first.sqlite
```

Use Ctrl+C to stop Catalogue. Stop Tap promptly with `docker compose -p catalogue-first down` to save bandwidth. The volume and SQLite file survive. These read-only commands work offline too.

```sh
npm run catalogue -- list .catalogue/first.sqlite
npm run catalogue -- get .catalogue/first.sqlite at://did:plc:ghxhnq7kuk2yazw23k3tnoau/uk.co.jedthompson.music.catalogue.recording/3n5c54naqvk2l
```

### Restart

If Tap is still running, repeat just the `start` command with the same file. To try the interruption, stop Catalogue alone, change the recording title in Artist and check the [public value](https://pds-e09a0bfc.us-east.host.bsky.network/xrpc/com.atproto.repo.getRecord?repo=did:plc:ghxhnq7kuk2yazw23k3tnoau&collection=uk.co.jedthompson.music.catalogue.recording&rkey=3n5c54naqvk2l). Restart Catalogue, check the changed CID with `get`, then restore the title and check again.

If both processes stopped, run both startup commands with the same names to reuse the copy. [Tap skips the relay backlog](../../../compose.yaml). An edit made while Tap was down may be missing. Use a rebuild to verify current state.

### Rebuild

Stop the first pair. Choose a **fresh Compose project and a fresh SQLite file**. Tap can have an empty queue after Catalogue acknowledges its events. Pointing a blank database at that queue could leave it empty. Reusing an old database could retain deleted records and mix event IDs from separate volumes.

```sh
docker compose -p catalogue-rebuild up --wait
npm run catalogue -- start .catalogue/rebuild.sqlite
```

Stop Catalogue with Ctrl+C after backfill, then run `docker compose -p catalogue-rebuild down`. Compare `list` for each file against public `com.atproto.repo.listRecords` pages for all three collections, following each cursor to the end. Use `get` for any address to inspect its value.

## Live checks · 23 December 2026

**Backfill.** With the [configured publisher](../../../shared/catalogue.ts), the first index stored one profile, two releases and two recordings within 1.8 seconds of logging `Tracking`. Every URI, CID and full value matched paginated PDS reads.

**Interruption.** Catalogue stopped at 03:32:05 UTC. Tap stayed online. At 03:32:14.963 Artist submitted a temporary title change to the recording above. The PDS showed the edit while SQLite still held the old title and Tap reported one queued event. On restart, Catalogue applied event 7 within 57 ms of logging `Tracking`. Artist submitted the restore at 03:32:41.788. The same recording kept its YouTube link throughout.

| Stored at (UTC) | Event | Title | CID |
| --- | --- | --- | --- |
| 03:32:02.400 | 4 | Loud Bark | `bafyreiefsmbablfmwaytnkmunfit7thesjaop3vbuf4zwpsthfa2vrvgv4` |
| 03:32:33.330 | 7 | Loud Bark (007B) | `bafyreibbsvcvijqafwh247y573rsfzywt4kjkbpiks4wgvyeinwf2dyr6a` |
| 03:32:42.250 | 8 | Loud Bark | `bafyreiefsmbablfmwaytnkmunfit7thesjaop3vbuf4zwpsthfa2vrvgv4` |

**Recovery.** Another Catalogue restart produced no new changes. We then stopped both processes and rebuilt into a fresh pair in 1.7 seconds from `Tracking`. Both files matched all five PDS records once each, including their values. Both processes are stopped. The commands above use the retained pairs on Jed's machine. To repeat the fresh rebuild here, change both names, for example to `catalogue-third` and `.catalogue/third.sqlite`.

## Review and handoff

The [index](../../../apps/catalogue/index.ts) assumes increasing event IDs per address within one Tap volume. Each SQLite write commits before acknowledgement. A deletion or invalid replacement clears the value and retains the latest ID so an older delivery cannot restore it. The `records` view exposes only current values. We tested recovery with Catalogue offline. Recovery of edits made with **Tap offline** remains unverified.

The independent reviewer compared both complete copies with the PDS and passed all nine Catalogue tests. Their separate file-backed test verified committed changes through a second read-only connection during acknowledgement. A trigger forced a failed delete, which stayed unacknowledged and succeeded on retry. Old deliveries after restart, edits, deletion and an invalid credit left the newer state intact. A release arriving first, six malformed recording references and unrelated later events behaved as expected.

`npm run check` passed formatting, lint, TypeScript, 250 tests and both frontend builds. On the first run an [unrelated Player sign-out test](../../../apps/player/App.test.tsx#L92) observed an un-aborted request. It passed in isolation and on the full rerun without any changes. Both Catalogue commands built separately.

**For [007C](007c-catalogue-api.md).** Use `.catalogue/rebuild.sqlite` to try the HTTP reader with Tap stopped. Can another client follow *North Pier (Single)* to *Loud Bark* by address and tell an unresolved track from a recording with no links?
