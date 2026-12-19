# First experiment · one writer and one independent reader

Dan Abramov's [A Social Filesystem](https://overreacted.io/a-social-filesystem/) describes how a scrobbler can write play records that an independent developer indexes. Borrow the shared record format and stable addresses. Keep access to this personal library private by default.

## Try it with the [demo library](../examples/0.3/demo/)

1. Read saves and subjects. Count listens by recording key. Show saved recordings whose count is zero. Expect only r2. It shares a title and credit with r3, which has one listen. The two plays of r1 count separately.
2. Have a second app create `listens/e4` with `{"recording":"r2","startedAt":"2026-02-04T08:00:00Z"}`. No existing record changes. Retry the write with the same key. Expect one listen for r2 and an empty report.
3. Remove `saves/r1`. Both listens to r1 must survive. Delete the report's local index and rebuild it using only the library. Expect the same result offline.

The report says nothing about listening outside the available history.

## Storage choices

A single JSON document works for a small export. Two clients replacing the same document from stale copies can lose a listen or undo an unsave. Version checks can detect conflicts, but would still force unrelated changes to compete. A transaction on one event avoids that particular problem.

Use real files for hand inspection. For a first working prototype, try SQLite with a unique key on (library, collection, key) and an index for listens by recording. Store one JSON body per row. Run the same reader against both representations. Measure bulk import and index rebuild time on 100,000 synthetic listens before choosing an export format. One file per event can be expensive to enumerate and back up.

## Questions for an AT Protocol binding

- Can a private repository expose each collection through a versioned lexicon while preserving keys across hosts?
- Can a player append an event for a known subject without reading other listens? How can it resolve or create a subject without gaining access to the entire library?
- Can a reader fetch only the linked subjects it needs? Can it rebuild its index after a missed update or an owner deletion?

Use synthetic data until the permission boundaries are demonstrated. The [core draft](../spec/0.3.md) leaves network behaviour open.
