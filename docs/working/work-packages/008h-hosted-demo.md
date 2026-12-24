# 008H · Follow a published single on the public sites

**Can a listener save a new single and follow an edited link from the same save with the development machine off?** Proposed after [008G1 · Deploy the apps from main](008g1-app-delivery.md). Record the local branch and starting commit when work begins.

1. Check each signed-in DID against the [publisher](../../../shared/catalogue.ts) and [listener](../../../apps/player/session/testAccount.ts) accounts before writing. Publish an identifiable single in Artist.
2. Find the same release through [ordinary HTTP](../../../apps/catalogue/api.md#follow-a-release) and Player from another network. Compare recording addresses and credits.
3. Save the track once in Player. Edit the recording title and a supported link in Artist. Read every write back from the appropriate repository.
4. Reload Player. Check the save and release are unchanged. With no [preferred video](../../architecture.md#what-happens-when-you-save-a-track) for this save, verify Listen selects the publisher’s edited link. Distinguish loading the embed from actual playback.

Record the public URIs, CIDs and observed indexing delays. The reviewer independently follows the public release and checks the write evidence without making another save. Update the [handoff](../implementation-plan.md) and note any remaining uncertainty.

Check provider usage, the $40 monthly ceiling and any leftover billable resources separately. A successful live edit leaves recovery of missed events unproven. See [008D](008d-live-discovery.md).
