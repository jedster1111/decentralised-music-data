# What would justify building this?

Two different claims need testing. A file that survives changing apps demonstrates portability. Two independently authorised apps operating on one live library demonstrate interoperability under user control. Do both before calling this a working ecosystem.

## Test interchange with existing formats

Start with the independent [0.2 draft](../spec/0.2.md). Use [the example](../examples/library.json) to test adapters for [MIX Core 2.0](https://www.tangle.music/mix/spec/) and [ListenBrainz listens](https://listenbrainz.readthedocs.io/en/latest/users/json.html). These experiments are proposals.

| Experiment | Pass condition |
| --- | --- |
| Write MIX items and lists without any sources or copies. Open and re-export with another implementation. | No fake URL, account or copy required. Unavailable items and repeated playlist entries survive. |
| Map saved, favourite and listen-later separately, then remove the save. | Intent and preference survive. No dependency on a translated playlist name. |
| Export the two North Pier subjects and the listen separately. Restore after a receiving app changes its local IDs. | Only the correct version has a play. A second import does not double the count. |
| Save an album without choosing an edition. | A release-group ID survives without inventing a release. |

MIX models copies and sources. Leave those details with the adapter. Where an external format requires missing information, show the user which records cannot be exported and why. Never invent a provider, quietly drop a listen or silently combine recordings. Keep the original input separate from the portable snapshot.

## Build in small steps

1. **Local notebook.** Start with manual recording entry, save, listen later, notes, search and export/restore. Support one input, a user-supplied JSON array of ListenBrainz listen objects. Map listened_at from Unix seconds to UTC, artist_name to fallback.artistCredit and track_name to fallback.name. Add a MusicBrainz reference for a trusted recording MBID. Offer suggested matches for review and keep ambiguous plays separate. Never require a MusicBrainz lookup. Show imported, ambiguous and rejected counts before committing.
2. **Independent reader.** Build a tiny command-line report without importing the notebook's model or database code. Run the example cases, then a real export. Open the export in a fresh notebook offline. Confirm the queue, notes, order and counts survive. Keep playlist editing and rating UI out of the first build, but retain their data on rewrite.
3. **Live access experiment.** Have a mock player append a listen and a separate report read it without re-exporting. Start with a local service over the same store. Try the identical test against AT Protocol Spaces. A network binding passes only if it enforces the permission tests below. No real streaming integration is needed.

For repeat imports, store a local import receipt and row-to-event mapping in the same transaction as the import. Retrying the identical file should be a no-op. Overlapping exports without stable event IDs require review. Matching timestamps and titles can flag candidates but cannot prove duplication. Import receipts are local, so after migration warn before reimporting old raw data.

## Live access tests

| Client | Must succeed | Must fail |
| --- | --- | --- |
| Player | Append a listen with a known ID or supply title and credit for the service to resolve | Read history, overwrite a listen, edit a note |
| Statistics app | Read listens and referenced subjects | Append or delete events, read notes or intentions |
| Saved recordings report | Combine read access to saves and history to find r2 | Read notes, tags, ratings or intentions |
| Owner | Correct matches, remove plays, export and revoke either app | A revoked client must fail on its next request |

Enforce these checks at the storage or service boundary, including direct requests outside the UI. A reader may retain what it already received. Never put private history in a public repository as a fallback.

[Spaces](https://atproto.com/specs/space) launched on the live network in December 2026. The [guide](https://atproto.com/guides/spaces) distinguishes space membership from finer permissions. Hosts can see stored data. Test actual client scopes, cross-host migration, revocation and restore with synthetic data before choosing this backend. If clients can bypass the intended restrictions, keep the local service and evaluate a mediating service or separate storage boundaries.

Compare with [MIX Access](https://www.tangle.music/mix/modules/access/), where listens:read includes listens:write. That matters for a truly read-only statistics client. Evaluate [teal.fm](https://teal.fm/) play records as an adapter once the precise lexicon revision and visibility are pinned. Defer ActivityPub until there is something the user wants to publish.

## Repository as it grows

Keep spec/, examples/ and docs/ together. Add tests/ for valid and invalid fixtures, apps/notebook/ for the first writer and apps/report/ for the independent reader. Add adapters/ only as integrations land. Keep provider lookup caches local to each app. Decide the implementation language when starting the notebook. A local database can index large histories while JSON remains an interchange experiment.

Before expanding scope, try a history of 100,000 events and measure import time, memory, export size and restore time. Estimate hosted storage and request costs per active user from those measurements. Test whether a user can recover their queue without the original app and whether an outside developer can implement the report from the written rules alone. If manual matching dominates setup or nobody returns to the queue, improve the standalone workflow before investing in federation.
