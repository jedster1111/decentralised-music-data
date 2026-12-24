# Prototype handoff

**[008 · Hosting](work-packages/008-hosting.md#what-we-verified) is complete.** London serves Player, Artist and Catalogue. On 24 December 2026 we found the same *Loud Bark* recording in both apps while signed out and through the public API. A [Player-only release](work-packages/008g1-app-delivery.md#player-only-proof--24-december-2026) left discovery running. [GitHub Pages is retired](work-packages/008g2-retire-pages.md#retirement-verified).

**Check costs after the next daily refresh.** DigitalOcean still showed 23 December transfer figures. Compare usage and actual project charges with the [$40 monthly ceiling](../hosting.md#what-keeps-costing-money). Fixed hosting is estimated at $30 before usage and tax.

## What could we try next?

- **[Follow a new single on the hosted sites](work-packages/008h-hosted-demo.md).** With the development machine off, publish in Artist, find the single from another network, save it in Player and edit the link. This would test whether the same save follows the edit. [007E](work-packages/007e-player-catalogue.md#live-trial--23-december-2026) did this locally and stopped at the embed.
- **Check recovery after an interruption.** [Restarting the original pair](work-packages/008c-private-cluster.md#private-rollout-and-handoff) worked. [008D was skipped](work-packages/008d-live-discovery.md). An edit and withdrawal during a pause would show whether discovery catches up or leaves stale public results.

**Question for Jed.** Should we try following a saved track through an edit first, or check how long a withdrawn track stays visible?

## Before widening account access

Keep the two test accounts for now. Revisit MusicBrainz identification and the [dependency review](work-packages/008a-hosting-review.md). Explain public visibility before saving. Verify the signed-in DID through [publication](../../apps/player/library/publishSave.ts), [readback](../../apps/player/library/writeChecks.ts) and account switches, including pending operations. Keep seed and migration scripts restricted. Test live searches, permissions, saving, reopening, editing and removal from the deployed site.

[Open experiments](README.md#what-could-we-try) · [Decisions by topic](README.md#what-did-we-decide) · [Package history](work-packages/)
