# Orchestrating a workstream

When Jed asks for orchestration, the main chat owns scope, design decisions and the demo across all packages. Brief the implementer or researcher and an independent reviewer directly. Neither delegates further unless Jed asks. When handing work over, tell Jed who owns the next step, what they are checking or changing and why.

Open each brief with the same question and the smallest result that would answer it. Give the reviewer the full diff from the recorded base, including uncommitted changes and new files, or the research evidence. Before building custom tooling or a separate rehearsal, ask whether a simpler approach would answer that question safely. Bring consequential trade-offs to Jed before committing to the extra work.

Ask the reviewer to answer three questions.

1. Does the demo or research answer the agreed question? What evidence supports that conclusion?
2. What concrete correctness, security or spending risks remain? Explain the consequence of each blocker.
3. What could we remove or simplify while preserving the result and agreed safeguards? If nothing stands out, say so.

Separate blockers from optional improvements. The orchestrator decides which findings need action now, coordinates fixes, verifies the result and brings it back to Jed. Leave optional improvements out of the package unless Jed agrees to expand it.
