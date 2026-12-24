# Prototype handoff

**London serves Player, Artist and Catalogue.** After [Pages retirement](work-packages/008g2-retire-pages.md#retirement-verified) on 24 December 2026, a signed-out search in [Player](https://music.jedthompson.co.uk/) found The Tide Tables. [Automatic delivery](work-packages/008g1-app-delivery.md#player-only-proof--24-december-2026) had already updated Player without replacing the other two apps.

## What remains open in [008 · Hosting](work-packages/008-hosting.md)?

- **Usage.** Check the first refreshed transfer report against the [monthly budget](../hosting.md#what-keeps-costing-money). The [last observation](work-packages/008g1-app-delivery.md#player-only-proof--24-december-2026) still showed the previous day’s figures.
- **Freshness.** [Restarting the original pair](work-packages/008c-private-cluster.md#private-rollout-and-handoff) worked. [008D was skipped](work-packages/008d-live-discovery.md). Recovery of missed edits and withdrawals remains unverified. Use the [operator guide](../../hosting/README.md) for live checks.
- **Hosted journey.** [007E](work-packages/007e-player-catalogue.md#live-trial--23-december-2026) followed an edited link locally. Opening the embed left actual playback untested.

[Agent onboarding](work-packages/documentation.md#agent-onboarding) is local on `codex/agent-onboarding`, based on `codex/docs-guidance`. Jed decides what to merge.

**Question for Jed.** Shall we try [008H](work-packages/008h-hosted-demo.md) to see whether a listener on another network can save a new single and follow its edited link with the development machine off?

## Before widening account access

Keep the two test accounts for now. Revisit MusicBrainz identification and the [dependency review](work-packages/008a-hosting-review.md). Explain public visibility before saving. Verify the signed-in DID through [publication](../../apps/player/library/publishSave.ts), [readback](../../apps/player/library/writeChecks.ts) and account switches, including pending operations. Keep seed and migration scripts restricted. Test live searches, permissions, saving, reopening, editing and removal from the deployed site.

[Open experiments](README.md#what-could-we-try) · [Decisions by topic](README.md#what-did-we-decide) · [Package history](work-packages/)
