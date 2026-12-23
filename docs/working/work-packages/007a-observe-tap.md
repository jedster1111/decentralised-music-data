# 007A · Watch a real recording arrive through Tap

**Verified.** Local branch `codex/007a-observe-tap` starts at `1e731d513c7c3658358f76ee6c67c3f4bf7c037e` on `codex/007-catalogue-plan`. See the [007 orchestration guide](007-catalogue.md#how-to-orchestrate-one-package).

**Question.** Can we run Tap locally and observe both existing records and a new edit from the real publisher?

## Scope

Give Jed a repeatable local command to start [Tap](https://github.com/bluesky-social/indigo/blob/main/cmd/tap/README.md) and a small [TypeScript consumer](https://github.com/bluesky-social/atproto/blob/main/packages/tap/README.md). Track the [test publisher DID](../../../shared/catalogue.ts) explicitly. Select the [profile, recording and release collections](../../lexicons.md#artist-catalogue). Keep Tap local and its state out of Git. Leave discovery, the catalogue database, API and frontend changes for later.

## Demo and acceptance

1. Start from fresh local Tap state. Show the existing profile, one release and its referenced recording. Compare their full AT URIs and versions with public PDS reads. Show how to distinguish initial data from a live change.
2. Use [Artist](../../../apps/artist/publish.ts) with the verified publisher account to make a temporary title edit on *North Pier*. Read it back from the PDS. Show the update arriving at the same recording URI with a changed CID. Restore the original title and verify both reads again. Leave the release and library alone.
3. Record the versions, start and stop commands, time to initial data, observed edit delay and a short sample of resource usage including inbound traffic. Identify anything the local setup needs after a restart.

**Reviewer challenge.** Confirm the event came through Tap while Player was closed. Check that unrelated record collections were filtered out. Identity events are expected. Keep credentials out of the evidence.

**Handoff.** Include a short event transcript and a verdict on running Tap locally. If initial sync succeeds but the edit never arrives, report that distinction before proposing [007B](007b-catalogue-index.md).

## Try it locally

Use Docker Desktop with Linux containers, Node 26 and npm 12. Run `npm ci` once at the repository root. Close Player. Start [Artist](http://127.0.0.1:5180/) separately with `npm run dev:artist` if making an edit. Sign in as the publisher first to keep the time on the firehose short.

```sh
docker compose -p observe-music up --wait
npm run observe:tap
```

The [observer](../../../apps/catalogue/observe.ts) registers the publisher and prints one JSON object per event to the terminal. Use only one consumer per Tap instance. [Tap splits events between connected clients](https://github.com/bluesky-social/indigo/blob/main/cmd/tap/README.md#http-api). The observer acknowledges after printing, so using it on an indexer's volume could consume the indexer's updates. No account or credentials are required to observe.

For a temporary edit, follow the recording URI from *North Pier (Single)*. Note its current title and CID, change only the title in Artist, then compare the `live: true` update with the [public recording](https://pds-e09a0bfc.us-east.host.bsky.network/xrpc/com.atproto.repo.getRecord?repo=did:plc:ghxhnq7kuk2yazw23k3tnoau&collection=uk.co.jedthompson.music.catalogue.recording&rkey=3n5c54naqvk2l). Restore the starting title and check both again. The checked-in example may be older than the live record.

**Stop** with Ctrl+C, then `docker compose -p observe-music down`. This keeps the Docker volume outside Git. Restart with the same commands. Tap can redeliver pending events or print nothing. For a fresh backfill, use a new project name after `-p` in both Docker commands. [Compose](../../../compose.yaml) listens on loopback and skips replaying the relay's backlog on startup. A restart can miss edits made while Tap was stopped. Use a fresh backfill to check the current state.

## Live checks · 23 December 2026

**Fresh volume.** Tap 0.1.10 on Docker Desktop 4.74.0 (Engine 29.4.3, Compose 5.1.4), `@atproto/tap` 0.4.30 on Node 26.15.1 and npm 12.2.3. The cached image took 2.3 seconds to start and pass its health check. From the prebuilt observer's `Tracking` line it took 1.37 seconds to see the identity and 1.71 seconds to see all five records. Tap logged the publisher's resync from its PDS. All five URI and CID pairs agreed with public `listRecords` reads. The repository also contained `app.bsky.actor.profile`, `app.bsky.graph.follow` and `chat.bsky.actor.declaration`. None came through.

Selected events in UTC. The release's only track matched event 4 exactly.

```text
03:25:04.823  1  identity  thetidetables.bsky.social  active
03:25:05.152  2  live=false  create  The Tide Tables
at://did:plc:ghxhnq7kuk2yazw23k3tnoau/uk.co.jedthompson.music.catalogue.profile/self
bafyreiarkgtuoust2p3uhcjwpaysnxbf6uufp2hvggri4i6gvyo7h5sdbm
03:25:05.155  4  live=false  create  Loud Bark
at://did:plc:ghxhnq7kuk2yazw23k3tnoau/uk.co.jedthompson.music.catalogue.recording/3n5c54naqvk2l
bafyreiefsmbablfmwaytnkmunfit7thesjaop3vbuf4zwpsthfa2vrvgv4
03:25:05.156  6  live=false  create  North Pier (Single)
at://did:plc:ghxhnq7kuk2yazw23k3tnoau/uk.co.jedthompson.music.catalogue.release/3n5c54naqvl2l
bafyreigj5amot65y36w5aikrz4ejzgdguu4zc2zrenxe7afqjpo4mm336u
```

**Edit and restore.** In a second fresh run the observer saw the same initial five records. The Chrome window had no Player tab. Both existing dev servers remained running. Artist checked the signed-in publisher DID and submitted two title changes. Both arrived on Tap's WebSocket at the same recording URI as event 4. Direct PDS `getRecord` reads matched each version. The YouTube link stayed in place, the recording regained its original CID and we left the release and library alone.

```text
03:26:31.148  7  live=true  update  Loud Bark (007A)
bafyreicm5fq4wud3fahl3rlkrheb5qshxcej3iegrolrwqassmfaxdn3aq
03:26:52.941  8  live=true  update  Loud Bark
bafyreiefsmbablfmwaytnkmunfit7thesjaop3vbuf4zwpsthfa2vrvgv4
```

From the automated Artist clicks at 03:26:30.576 and 03:26:52.586 UTC to the observer's receipt took **572 ms and 355 ms** on this machine. These two timings include the submission.

**Cost.** Three `docker stats --no-stream` samples over 8.1 seconds showed 12–16% CPU and 16.75–18.68 MiB of memory for Tap alone. Inbound traffic rose from 7.5 to 39.3 MB, about **3.9 MB/s**. Even with one DID and three collections, Tap downloads the relay stream. Practical for short local trials. Stop the container between trials, especially on metered connections.

## Review and handoff

The independent reviewer reproduced the five-record backfill, checked the live transcript against public reads and found a restart case. Stopping Tap about two seconds after printing left six events in its outbox. Restarting with that volume redelivered IDs 1–6 without another repository fetch. Restarting our first volume showed an empty outbox and no events in five seconds. The indexer must handle repeated deliveries.

`npm run check` passed formatting, lint, TypeScript, 244 tests and both frontend builds. The [three new tests](../../../apps/catalogue/events.test.ts) exercise release references, changes at the same address, deletes, unexpected input and invalid records. `npm run complexity` flagged no new functions.

**For [007B](007b-catalogue-index.md).** A malformed record currently triggers an error before acknowledgement. Retrying it could block later changes from that publisher. The indexer needs to distinguish invalid data from a failed database write, check recording references beyond schema validation and acknowledge only after the result is stored. Can a stopped consumer catch up while Tap stays online, and does a fresh rebuild agree with the PDS?
