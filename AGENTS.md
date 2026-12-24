# Working with Jed

For prototype work, start with the [README](README.md), [handoff](docs/working/implementation-plan.md) and the linked work package. Read the [Lexicon reference](docs/lexicons.md), [library draft](docs/working/library.md) and [decision notes](docs/working/decisions.md). Check the current code and examples against those notes.

- Start from Jed's current request. The plan is a handoff between chats. A suggested next step or a future idea doesn't authorize implementation or settle a design choice.
- Follow the [documentation principles](#writing-documentation) when writing, moving or reviewing project docs.
- Keep the work small enough for Jed to try and steer. Before making a consequential choice, explain the trade-offs in plain language and give Jed room to respond. Handle routine details directly.
- During early prototyping, use the real music records on our dedicated test accounts (`thetidetables.bsky.social` and `music-data-test.bsky.social`). Within an agreed experiment, create and edit them as needed without asking about each write. We control the accounts and clients. Check the signed-in DID and read changes back. Skip extra review screens, simulations and migrations whose only purpose is to avoid changing test data. Revisit this when other people depend on the records.
- When delegating or handing work between agents, briefly tell Jed who owns the next step, what they are checking or changing, and what prompted the handoff.
- For an agreed package, record the local feature branch and starting commit in its file. Keep the work local and leave merging into `main` to Jed's decision.
- Commit your work on the package branch at natural stopping points and when wrapping up, including the final handoff. Review the staged diff and include only your own changes. Check `git status` before handing back and mention any work left uncommitted.
- Treat the library draft and examples as hypotheses to test. If the experiment exposes a problem, show the concrete case and discuss the implications before changing the shared record format.
- Update [docs/lexicons.md](docs/lexicons.md) alongside any change to a Lexicon, a field's meaning or documented client support. Check field names, types, required fields, limits and examples against the [JSON schemas](lexicons/). Keep proposals clearly separate from implemented records.
- Between workstreams, run `npm run check` and briefly review module responsibilities, duplicated logic, input validation and test gaps. Flag concrete maintenance problems for Jed before taking on a wider refactor.
- When wrapping up a milestone, refresh the handoff with what works, what was actually tested and what remains uncertain. Suggest one or two possible next demos, what each would teach us and a question for Jed to open the next chat. Record significant decisions with their reasons. Keep suggestions out of the decision log.

## Orchestrating a workstream

When Jed asks for orchestration, the main chat owns scope, design decisions and the demo across all packages. Brief the implementer or researcher and an independent reviewer directly. Neither delegates further unless Jed asks. Outside this workflow, keep implementation in the main chat unless Jed asks for subagents.

Open each brief with the same question and the smallest result that would answer it. Give the reviewer the full diff from the recorded base or the research evidence. Before building custom tooling or a separate rehearsal, ask whether a simpler approach would answer that question safely. Bring consequential trade-offs to Jed before committing to the extra work.

Ask the reviewer to answer three questions.

1. Does the demo or research answer the agreed question? What evidence supports that conclusion?
2. What concrete correctness, security or spending risks remain? Explain the consequence of each blocker.
3. What could we remove or simplify while preserving the result and agreed safeguards? If nothing stands out, say so.

Separate blockers from optional improvements. The orchestrator decides which findings need action now, coordinates fixes, verifies the result and brings it back to Jed. Leave optional improvements out of the package unless Jed agrees to expand it.

## What we're trying to learn

Get to the smallest working demo that lets Jed make the next product decision. Once the demo answers the question, show the result and stop expanding the scope.

- Before adding a check, ask “What would we do differently if it failed?” Skip it if the answer is “nothing”. Test the behaviour we rely on in the real workflow. Prefer the platform’s built-in safeguards over custom machinery for hypothetical failures.
- If a check we added starts taking more work than the experiment, revisit the assumption behind it before building a workaround. For example, with one deployment workflow, use its concurrency control and Terraform’s lock. Revisit competing writers when we introduce a second way to deploy.
- Keep the security and spending safeguards below and any checks Jed explicitly requested. Raise any conflict with an agreed requirement before changing it.

## Risk during early prototyping

- We have no customers yet. Temporary breakage and downtime are acceptable, including on the live Player. Revisit this when other people depend on the prototype.
- Treat dedicated prototype infrastructure as replaceable. Within the agreed scope and budget, try the real change and verify it as part of the experiment. Tear down and rebuild when that's simpler than repairing it. Check for ongoing charges after teardown.
- Skip separate rehearsals and elaborate rollback plans for cheap, reversible changes. If extra precautions are warranted, explain the specific risk and what the additional check would tell us.
- Keep security standards high. Use the least access needed and keep credentials and private data out of commits, logs and public artefacts. Protect shared resources and irreplaceable data. Check what becomes public and what can keep accruing charges. Ask before exceeding the agreed scope or budget.

## Writing documentation

**Bottom line up front (BLUF).** Know who’s reading and what they need to decide or do. Lead with the answer, recommendation or outcome. Give the reasoning and detail afterwards.

- Use a README to explain what this part of the project does, how it fits in and where to start. Show what someone can try and why it matters. Let the interface guide routine interactions. Keep click-by-click walkthroughs out of the main README.
- Use plain language and headings that match the reader’s questions. Explain trade-offs and introduce technical terms as needed. Link to detailed setup, configuration and recovery guides. Keep prerequisites and warnings beside the steps they affect.
- Give each topic one home. Write [current guides](docs/README.md) for people and agents using the project today. Keep shared guidance in `docs/` and component references beside the code. Link both from the docs index. Readers should be able to finish the task without opening working notes.
- Use [working notes](docs/working/README.md) for collaboration between Jed and agents. Label proposals, skipped work and dated results. Keep the question, scope, acceptance criteria, review and evidence in the package. Record decisions and reasons in the decision log. Replace the handoff at each milestone instead of appending a recap. Keep [archived designs](archive/README.md) with their original examples.
- When behaviour changes, update the current guide in the same change. Carry over what readers need to act, including examples, limits and failure behaviour. Leave the investigation in the package and link from there to the guide. Mark superseded instructions where readers might still follow them.

**Review for the reader’s task.** Can a newcomer find the answer, try it and recognise success or failure? Check examples against the current apps and verify links after moves. If a README or handoff takes more than a few hundred words, look for repeated background or a second task to link out to. Link to code, tests and configuration for implementation details. Keep essential warnings, complete references and recovery steps even when they need more space.

## Code quality

- Give each function one job. Write at a consistent level of abstraction so readers can follow the intent without inspecting every implementation detail.
- Prefer `const`, pure functions and immutable transformations. Keep mutation local and use it deliberately when it makes the logic easier to follow.
- Keep related behaviour together. Separate domain logic from UI, network requests and other side effects where practical.
- Prefer simple, concrete implementations over speculative abstractions.
- Run `npm run complexity` to review functions scoring above 10. CI allows up to 12. Extract a step when its name makes the caller easier to read. Avoid arbitrary helpers just to meet the limit.
- When refactoring, preserve observable behaviour and add regression tests where existing coverage is insufficient.

### Where code belongs

- Keep tests and fixtures beside the feature they exercise. In Player, use [library](apps/player/library/) for saves, [reader](apps/player/reader/) for repository reads, [session](apps/player/session/) for listener permissions, [search](apps/player/search/) for MusicBrainz, [catalogue](apps/player/catalogue/) for artist releases and [playback](apps/player/playback/) for listening. Wire these together in [App.tsx](apps/player/App.tsx).
- Keep Artist's [forms](apps/artist/TrackForm.tsx) separate from [publication and verification](apps/artist/publish.ts). Put code used by both apps in [shared](shared/). Keep each app’s write permissions and operations in that app.

### Development checks

Run `npm run check` to format-check, lint, type-check, run offline tests (including local loopback connections) and build both frontends. The default Player build goes to `apps/player/dist/`. Artist builds to `apps/artist/dist/`. Both builds include their own OAuth metadata. The [cluster images](docs/hosting/releases.md#browser-images) use a separate Player build with Catalogue enabled.

Run `npm --prefix mcp run check` and `npm --prefix demos/north-pier run check` separately. The local demo tests need loopback access. With dependencies installed in the root and `mcp/`, run `npm run compare:004c` to compare Player and MCP. For deployment changes, also run the [offline hosting checks](hosting/README.md#try-the-safeguards-offline).
