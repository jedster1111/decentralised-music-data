# 007D · Discover a publisher without a DID list

**Agreed.** Local branch `codex/007d-discover-publishers` starts at `55913207a23898541e7b36cb3795711ee2f04e68` on [007C](007c-catalogue-api.md)'s `codex/007c-catalogue-api`. Follow the [007 orchestration guide](007-catalogue.md#how-to-orchestrate-one-package). Allow 30 seconds for the initial discovery trial.

**Question.** Can a publisher appear in search simply by maintaining a music profile in their own repository?

## Scope

Try Tap's [signal collection and record filters](https://github.com/bluesky-social/indigo/blob/main/cmd/tap/README.md#network-boundary-modes) with the current [catalogue collections](../lexicons.md#artist-catalogue).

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
