# 007A · Watch a real recording arrive through Tap

**First experiment.** Local branch `codex/007a-observe-tap` starts at `1e731d513c7c3658358f76ee6c67c3f4bf7c037e` on `codex/007-catalogue-plan`. Follow the [007 orchestration guide](007-catalogue.md#how-to-orchestrate-one-package).

**Question.** Can we run Tap locally and observe both existing records and a new edit from the real publisher?

## Scope

Give Jed a repeatable local command to start [Tap](https://github.com/bluesky-social/indigo/blob/main/cmd/tap/README.md) and a small [TypeScript consumer](https://github.com/bluesky-social/atproto/blob/main/packages/tap/README.md). Track the [test publisher DID](../../shared/catalogue.ts) explicitly. Select the [profile, recording and release collections](../lexicons.md#artist-catalogue). Keep Tap local and its state out of Git. Leave discovery, the catalogue database, API and frontend changes for later.

## Demo and acceptance

1. Start from fresh local Tap state. Show the existing profile, one release and its referenced recording. Compare their full AT URIs and versions with public PDS reads. Show how to distinguish initial data from a live change.
2. Use [Artist](../../apps/artist/publish.ts) with the verified publisher account to make a temporary title edit on *North Pier*. Read it back from the PDS. Show the update arriving at the same recording URI with a changed CID. Restore the original title and verify both reads again. Leave the release and library alone.
3. Record the versions, start and stop commands, time to initial data, observed edit delay and a short sample of resource usage including inbound traffic. Identify anything the local setup needs after a restart.

**Reviewer challenge.** Confirm the event came through Tap while Player was closed. Check that unrelated record collections were filtered out. Identity events are expected. Keep credentials out of the evidence.

**Handoff.** Include a short event transcript and a verdict on running Tap locally. If initial sync succeeds but the edit never arrives, report that distinction before proposing [007B](007b-catalogue-index.md).
