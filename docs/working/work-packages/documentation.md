# Separate current documentation from working notes

Local branch `codex/docs-structure` starts at `b3238092fae9bdb4f6132b48c2e453cef7c0ebb4` on `codex/007e-player-catalogue`. This first update covered the apps as of 007.

## Scope and review

Jed wanted readers to understand the current apps without having to identify which experiments still apply. Four agents handled separate parts of the change.

| Part | Check |
| --- | --- |
| [Working notes](../README.md) | Preserve the 25 existing documents and repair relative links after the move. |
| [Architecture](../../architecture.md) | Show direct repository access and the optional Catalogue service. Trace one listener save through playback. |
| [Catalogue setup](../../running-catalogue.md) and [HTTP API](../../../apps/catalogue/api.md) | Give a new reader a path from an empty index to a release lookup without relying on a particular developer’s files. |
| [Lexicon reference](../../lexicons.md) | Keep the existing reference address. Check schemas, examples and client limits against the current code. |

The lead updated the entry points and a separate reviewer checked the changes. The moved documents kept their text apart from relative link targets. The review found no outstanding issues.

## Verification

Both diagrams rendered in Mermaid CLI. Local links and heading references resolved. Generated validators accepted all nine example files and four inline records. The live read-only MCP demo found the two distinct *Windowlicker* saves. The PowerShell API walkthrough opened *North Pier (Single)* on the existing local service and returned *Loud Bark* at the example recording address.

Root checks passed with 270 tests and both frontend builds. MCP passed 14 tests and North Pier passed 11. Both Compose configurations were checked without starting Tap. We didn’t rebuild a live index or change public records.

## Hosting guide and README update

Local `codex/docs-hosting-guide` starts at `7eb768c0b4917ad2a41d814c595f10379e12497d`. [Hosting and deployment](../../hosting.md) follows an artist search and a Player release. The [hosting README](../../../hosting/README.md) points operators to release, infrastructure and discovery procedures. The project, MCP and North Pier READMEs put a first example before implementation details.

Both public sites returned HTTP 200. Catalogue found The Tide Tables, *North Pier (Single)* and the recording *Loud Bark*. The live MCP demo returned a complete library with two *North Pier* saves. One referenced that recording. We checked the links and heading targets locally. All 295 root tests passed with loopback access and both apps built. The 9 hosting tests, offline Kubernetes rendering, 14 MCP tests and 11 North Pier tests passed. The demo tests used existing local audio. No deployments, sign-ins or public writes.

## Keep current guidance separate from working notes

**Can a person or agent maintain the prototype without reconstructing a past experiment?** Local `codex/docs-guidance` starts at `ee7fc2fd7c832c6ce86b88e2735c16ef7c0acbcc` on `codex/docs-hosting-guide`. The first commit includes the pending orchestration agreement at Jed’s request.

The review covered 62 Markdown files. Both reviewers found that replacing the discovery disks could leave automatic releases pointing to the old index. They also found temporary maintenance linked to permanent withdrawal. Trace those paths against the manifests, clarify local checks and make the handoff easy to replace. Keep the historical evidence. No rollout, data changes or new enforcement tools.

**Outcome.** Current guides stand alone. The only routes from them to working notes are the docs index and contributor instructions. The handoff now points to the latest results, outstanding checks and one question. We used a few hundred words as a prompt to review a README or handoff. A fixed limit could encourage cutting essential warnings or splitting a procedure across pages.

**Checked locally.** Fixed the existing API Markdown formatting failure. Three loopback tests timed out in the sandbox. With loopback access, all 295 root tests and both builds passed. The 9 hosting tests, offline Kubernetes render, three Compose configurations, 14 MCP tests and two-reader comparison passed. Checked local Markdown paths and headings. The numeric-domain discrepancy remains. Complexity reported ten existing warnings. No live installs, recovery drills, billing checks or public writes.

## Agent onboarding

**Can an agent start a task without reading the full decision history and two descriptions of the library?** Local `codex/agent-onboarding` starts at `68a78a885ef0cb5e2619eab9579bc9ed86460f42` on `codex/docs-guidance`.

Jed agreed to keep common safeguards in [AGENTS.md](../../../AGENTS.md) and link to guidance by task. Preserve the decisions and their reasons. Consolidate implemented library rules in the [Lexicon reference](../../lexicons.md) and keep open questions separate. No app, schema, deployment or data changes.

Check the reading paths for code, documentation, records, hosting and orchestration. Compare the old and new guidance for missing safeguards and unique examples, check client behaviour against the code and verify local links and headings.

**Outcome.** Common reading fell from 11,405 to 1,162 words, counting the instructions and required background before the package and task-specific guides. [AGENTS.md](../../../AGENTS.md) routes all five tasks. The [topic index](../README.md#what-did-we-decide) links to the unchanged decision history. Agents still see public write checks, limits on authority and spending, local commits and milestone duties on entry. The orchestration guide retains the three review questions.

**Library review.** Compared the draft with schemas, examples and Player’s membership, retry, edit and removal paths. The [reference](../../lexicons.md#working-with-saves) distinguishes Player’s release edit from the example of another client adding an ID. [Duplicate merging and listening history](../library.md) remain open. Updated historical links without treating earlier trials as current behaviour.

**Checked locally.** Verified local Markdown links and headings across 65 files. Generated validators accepted nine example files and four inline records. With loopback access, all 295 root tests and both builds passed. MCP passed 14 tests and North Pier passed 11 using existing audio files. The reader comparison passed with the known numeric-domain difference. Complexity reported ten existing warnings. No live changes.

Jed approved the full documentation branch. We replayed it on GitHub’s `main` and verified identical final files. Both [branch checks](https://github.com/jedster1111/decentralised-music-data/actions/runs/51483972468) passed before fast-forwarding to `e7f9898`. The [main run](https://github.com/jedster1111/decentralised-music-data/actions/runs/51484183863) passed after retrying the intermittent [Player sign-out test](../../../apps/player/App.test.tsx#L83). All three apps skipped publication.

## Review before committing

**Can Jed review uncommitted changes and pick up unfinished work in another chat?** Local `codex/review-workflow` starts at `e7f989845a0cef79b22d720aa98168e8eff58ba9` on `main`.

The [agent instructions](../../../AGENTS.md#finish-the-work) cover review, feedback, approval and a checked fast-forward. Jed flagged that a pending review entry would go stale as soon as he approved the changes. Use the working tree during review and add an entry to the [handoff](../implementation-plan.md) only when another chat needs to pick up unfinished work.
