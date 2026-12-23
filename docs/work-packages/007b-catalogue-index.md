# 007B · Keep a rebuildable copy of the music records

**In progress.** Local branch `codex/007b-catalogue-index` starts at `93a5139d2e4e9db8bb5a7df20ec71c88529bdbd6` on [007A](007a-observe-tap.md)'s `codex/007a-observe-tap`. See the [007 orchestration guide](007-catalogue.md#how-to-orchestrate-one-package).

**Question.** Can Catalogue recover the publisher's current records without duplicates or a dependency on either frontend?

## Scope

Extend the consumer into a standalone Catalogue process. Try SQLite with a separate file from Tap. Store valid [catalogue records](../lexicons.md#artist-catalogue) by full AT URI, retaining their CID and value. Use the generated validators and [recording address rules](../../shared/identifiers.ts). Keep a way to inspect one record and list indexed addresses locally. Defer HTTP, search and Player.

## Demo and acceptance

1. With the explicit test DID, index the real profile, releases and recordings. Compare the URI and CID sets with current direct reads for all three collections. Restart Catalogue and show the same records once each.
2. Stop only Catalogue. Leave Tap running. Make and verify a temporary edit in Artist. Restart Catalogue and observe the changed CID. Restore the original value and verify the index catches up.
3. Rebuild into fresh local files, including fresh Tap state or an explicitly verified backfill procedure. Compare the resulting records with the PDS again. Keep the previous files for comparison. Acknowledged events may no longer be available from an existing Tap instance.

**Reviewer challenge.** Test redelivery, a failed database write, a deletion, an invalid replacement and a release arriving before its recording. Persist changes before acknowledging events. Verify one bad record cannot stall unrelated records or leave an invalidated version appearing current. Use focused offline tests for failure cases alongside the live demo.

**Handoff.** Document restart and rebuild separately. State which process was offline in each test and what remains unknown about a full outage. Show Jed how to inspect one recording before [007C](007c-catalogue-api.md).
