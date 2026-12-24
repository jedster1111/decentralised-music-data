# Working notes for Jed and agents

Start with the [handoff](implementation-plan.md) to pick up the current question. To **use or operate the apps**, follow the [current guides](../README.md). Commands in an experiment may depend on its original branch, accounts or local files.

## What did we decide?

[Decisions](decisions.md) record the reasons behind choices and when we changed direction. [Work packages](work-packages/) hold the brief, starting revision, review, evidence and remaining uncertainty for each experiment. The [hosting plan](work-packages/008-hosting.md) links the individual deployments. When Jed requests orchestration, use the [briefing and review agreement](orchestration.md).

Look up the relevant decision and check for later revisions in the same topic.

- [Initial scope](decisions.md#initial-scope) · [Local browser](decisions.md#local-browser) · [Repository and test account](decisions.md#public-repository-experiment) · [Search and library writes](decisions.md#after-milestone-2)
- [Work packages and independent clients](decisions.md#after-building-the-library-manager) · [MCP](decisions.md#read-only-music-library-mcp-server) · [YouTube playback](decisions.md#independent-youtube-player)
- [Distribution](decisions.md#artist-led-distribution) · [Artist records and listener references](decisions.md#artist-catalogue-design) · [Player and Artist](decisions.md#player-and-artist)
- [Catalogue and discovery](decisions.md#independent-music-catalogue) · [Hosting and releases](decisions.md#hosting-the-prototype) · [Dependencies](decisions.md#dependency-maintenance)

## What could we try?

Can artists change distributors and get paid without losing their listeners? Can listeners change apps without losing their library or purchases? [Brittany Ellich’s Agent Apps](https://brittany-ellich.offprint.app/a/3n4vg6pm7gl23-agent-apps-interoperable-apps-your-personal-agent-can-use) inspired the prototype.

- [Listener library questions](library.md) cover duplicate saves and listening history. The [artist catalogue draft](artist-catalogue.md) explores how clients interpret records. Check the [Lexicon reference](../lexicons.md) for implemented behaviour.
- [Artist attribution](artist-attribution.md) asks how to distinguish a publisher’s claims from an artist’s endorsement.
- [Player experiments](player-experiments.md) cover matching, queues and portable preferences. [Distribution ideas](music-distribution.md) ask how access and purchases could survive a change of provider.
- Other open questions include subscriber playback versus previews and how an agent could get permission to make and verify a public save.

## Earlier work

Earlier experiments covered [reading a public library](work-packages/001-library-mcp.md), [YouTube playback](work-packages/002-youtube-player.md), [distribution](work-packages/003-atproto-music-distribution.md), [catalogue design](work-packages/004a-artist-catalogue.md), [distributor changes](work-packages/004b-distributor-change.md), [reader comparisons](work-packages/004c-reader-interoperability.md), [local saves](work-packages/004d-save-and-play.md), [public saves](work-packages/005-public-records.md), [Player and Artist](work-packages/006-player-artist.md), [independent discovery](work-packages/007-catalogue.md) and [hosting and automatic delivery](work-packages/008-hosting.md#what-we-verified).

The [manager history](library-manager-history.md) includes the [completed test-account migration](test-account.md). The [archive](../../archive/README.md) contains earlier designs with different privacy assumptions. The [documentation reviews](work-packages/documentation.md) record what was checked at each revision.
