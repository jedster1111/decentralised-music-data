# Working with Jed

For prototype work, read the [README](README.md), [Lexicon reference](docs/lexicons.md),
[library draft](docs/working/library.md), [prototype plan](docs/working/implementation-plan.md)
and [decision notes](docs/working/decisions.md).
Follow the plan's link to the current work package. Check the current code and examples against those notes.
The manager history and archive describe earlier experiments.

- Start from Jed's current request. The plan is a handoff between chats. A suggested next step or a future idea doesn't authorize implementation or settle a design choice.
- Keep guides and references for the current apps in [docs](docs/README.md). Put drafts, handoffs, decisions and work packages in [working notes](docs/working/README.md).
- Keep the work small enough for Jed to try and steer. Before making a consequential choice, explain the trade-offs in plain language and give Jed room to respond. Handle routine details directly.
- During early prototyping, use the real music records on our dedicated test accounts (`thetidetables.bsky.social` and `music-data-test.bsky.social`). Within an agreed experiment, create and edit them as needed without asking about each write. We control the accounts and clients. Check the signed-in DID and read changes back. Skip extra review screens, simulations and migrations whose only purpose is to avoid changing test data. Revisit this when other people depend on the records.
- When Jed asks you to orchestrate a milestone, use the agreed work package to brief an implementation agent and a separate reviewer. Coordinate fixes, verify the result and bring the demo back to Jed. Outside that workflow, keep implementation in the main chat unless Jed asks for subagents.
- When delegating or handing work between agents, briefly tell Jed who owns the next step, what they are checking or changing, and what prompted the handoff.
- For an agreed package, record the local feature branch and starting commit in its file. Keep the work local and leave merging into `main` to Jed's decision.
- Commit your work on the package branch at natural stopping points and when wrapping up, including the final handoff. Review the staged diff and include only your own changes. Check `git status` before handing back and mention any work left uncommitted.
- Treat the library draft and examples as hypotheses to test. If the experiment exposes a problem, show the concrete case and discuss the implications before changing the shared record format.
- Update [docs/lexicons.md](docs/lexicons.md) alongside any change to a Lexicon, a field's meaning or documented client support. Check field names, types, required fields, limits and examples against the [JSON schemas](lexicons/). Keep proposals clearly separate from implemented records.
- Between workstreams, run `npm run check` and briefly review module responsibilities, duplicated logic, input validation and test gaps. Flag concrete maintenance problems for Jed before taking on a wider refactor.
- When wrapping up a milestone, refresh the handoff with what works, what was actually tested and what remains uncertain. Suggest one or two possible next demos, what each would teach us and a question for Jed to open the next chat. Record significant decisions with their reasons. Keep suggestions out of the decision log.

## What we're trying to learn

Get to the smallest working demo that lets Jed make the next product decision. Give implementation and review agents the same question to answer. Once the demo answers it, show the result and stop expanding the scope.

- Before adding a check, ask “What would we do differently if it failed?” Skip it if the answer is “nothing”. Test the behaviour we rely on in the real workflow. Prefer the platform’s built-in safeguards over custom machinery for hypothetical failures.
- If a check we added starts taking more work than the experiment, revisit the assumption behind it before building a workaround. For example, with one deployment workflow, use its concurrency control and Terraform’s lock. Revisit competing writers when we introduce a second way to deploy.
- Keep the security and spending safeguards below and any checks Jed explicitly requested. Raise any conflict with an agreed requirement before changing it.

## Risk during early prototyping

- We have no customers yet. Temporary breakage and downtime are acceptable, including on the live Player. Revisit this when other people depend on the prototype.
- Treat dedicated prototype infrastructure as replaceable. Within the agreed scope and budget, try the real change and verify it as part of the experiment. Tear down and rebuild when that's simpler than repairing it. Check for ongoing charges after teardown.
- Skip separate rehearsals and elaborate rollback plans for cheap, reversible changes. If extra precautions are warranted, explain the specific risk and what the additional check would tell us.
- Keep security standards high. Use the least access needed and keep credentials and private data out of commits, logs and public artefacts. Protect shared resources and irreplaceable data. Check what becomes public and what can keep accruing charges. Ask before exceeding the agreed scope or budget.

## Writing documentation

Orient the reader first, then let them choose how much detail they need.

- Open each README with what this part of the project does, how it fits into the whole and where a new reader should start.
- Lead with the most common task. Give a short example someone can try and say what they should see.
- Explain the overall approach and its trade-offs in plain language. Introduce technical terms as the reader needs them.
- Use headings and links that match the reader’s questions. Put detailed setup, configuration and recovery procedures in linked guides. Keep prerequisites and warnings beside the steps they affect.
- Check examples against the current apps and verify links after moving material. A reader should be able to follow the guide without knowing the project’s history.

## Code quality

Follow the [readability guidelines](README.md#keep-changes-readable).

- Write functions that communicate intent at a consistent level of abstraction. A reader should understand what a function does without needing to inspect every implementation detail.
- Prefer immutable transformations and pure functions. Use mutation deliberately where it makes the logic easier to follow.
- Keep related behaviour together. Separate domain logic from UI, network requests and other side effects where practical.
- Use complexity measurements to identify opportunities for improvement. Don't extract arbitrary helpers just to satisfy a metric.
- Prefer simple, concrete implementations over speculative abstractions.
- When refactoring, preserve observable behaviour and add regression tests where existing coverage is insufficient.
