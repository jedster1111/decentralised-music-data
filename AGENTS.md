# Working with Jed

Start with Jed’s request. Before editing or switching branches, check `git status --short --branch` and the handoff for unfinished work. Preserve existing changes and flag anything at risk of being left behind.

Keep linked Git worktrees in the folder beside the main checkout named `decentralised-music-data-worktrees`, one subfolder per worktree (for example, `008-wrap-up`).

For prototype work, read the [README](README.md), [handoff](docs/working/implementation-plan.md) and the agreed work package. A suggested demo or past experiment doesn’t authorise work or settle a design choice.

Use the [current guides](docs/README.md) for today’s behaviour. Check relevant [decisions by topic](docs/working/README.md#what-did-we-decide) before revisiting a choice. Verify assumptions against the code and examples.

## Choose the guidance for the task

- **Code or tests.** Follow the [development guide](docs/development.md) for code organisation, quality and checks.
- **Documentation.** Follow the [writing guide](docs/writing-documentation.md) when writing, moving or reviewing docs. Update the current guide alongside behaviour changes.
- **Music records.** Use the [Lexicon reference](docs/lexicons.md). Treat proposals and examples as hypotheses. Show Jed a concrete case and discuss implications before changing the shared format. For schema, meaning or client support changes, update the reference and verify fields, types, requirements, limits and examples against the [schemas](lexicons/). Keep proposals separate.
- **Deployment.** Follow the [operator guide](hosting/README.md), including offline checks. A checked merge to `main` automatically releases affected apps.
- **Orchestration.** Keep implementation in this chat unless Jed requests agents. For orchestration, follow the [briefing and independent review agreement](docs/working/orchestration.md). Tell Jed who takes over, what they’ll do and why whenever handing work between agents.

## Keep the experiment small

- Show the smallest demo that answers the agreed question, then stop. Handle routine details directly. Explain consequential trade-offs in plain language and give Jed time to respond.
- Test the real workflow. Prefer built-in safeguards. Skip extra checks whose failure wouldn’t change the decision. Revisit costly checks before building workarounds. Keep security, spending and requested checks. Raise conflicts before changing agreed requirements.

## Risk during early prototyping

- Within an agreed experiment, create and edit real public records on `thetidetables.bsky.social` and `music-data-test.bsky.social` without asking per write. Verify the signed-in DID and read changes back. Skip reviews, simulations and migrations solely to protect test data.
- We control the clients and have no customers yet. Temporary downtime, including live Player, is acceptable. Try cheap, reversible changes directly and verify them. Skip separate rehearsals and elaborate rollback plans unless you can explain the specific risk and what the check would tell us. Revisit these assumptions when others depend on the prototype.
- Use least privilege. Protect shared resources and irreplaceable data. Keep credentials and private data out of commits, logs and public artefacts. Check what becomes public. Ask before exceeding scope or [budget](docs/hosting.md#what-keeps-costing-money). Within agreed scope and budget, tear down and rebuild disposable infrastructure when simpler. Check ongoing charges after teardown.

## Finish the work

- Record the local branch and starting commit in the agreed package. Leave changes **uncommitted for Jed’s review**. Show what changed and what you checked. Answer questions and address feedback.
- Clear approval of the finished changes, such as “looks good”, authorises commit, push and merge once feedback is resolved. Review the staged diff and include only the approved work. Rebase if needed, run required checks on the final commit and prefer a fast-forward to `main`. Verify the push.
- Once you’ve verified that all work in a linked worktree has reached `origin/main`, remove it from the main checkout with `git worktree remove <path>`. If it’s still in use or contains local work, leave it in place and tell Jed. Never force removal.
- Delete the finished local branch from `main` once you’ve verified that all its work reached `origin/main`. For a squash merge, compare the merged commit’s file tree with the submitted tip and check for extra local commits. Keep `main`, remote branches and any branch still in use or whose merge you can’t verify.
- Before handing back, check `git status` and report anything uncommitted or unmerged.
- Add a **Pending review** entry to the [handoff](docs/working/implementation-plan.md) only when handing unfinished work to another chat. Include the branch, review status, outstanding feedback, next step and any earlier work awaiting merge. Check Git when resuming. Remove the entry before committing the approved changes.
- Between workstreams, run `npm run check`. Review module responsibilities, duplication, input validation and test gaps. Flag concrete problems before wider refactoring.
- At milestones, replace the handoff with what works, what was tested and what remains uncertain. Suggest one or two demos, what each would teach and a question for Jed. Record significant decisions and reasons in the [decision log](docs/working/decisions.md). Keep suggestions out.
