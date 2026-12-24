# Writing documentation

**Lead with what the reader needs.** Know who’s reading and what they need to decide or do. Give the answer, recommendation or outcome before the reasoning and detail.

- Use a README to explain what this part of the project does, how it fits in and where to start. Show what someone can try and why it matters. Let the interface guide routine interactions. Keep click-by-click walkthroughs out of the main README.
- Use plain language and headings that match the reader’s questions. Explain trade-offs and introduce technical terms as needed. Link to detailed setup, configuration and recovery guides. Keep prerequisites and warnings beside the steps they affect.
- Give each topic one home. Write [current guides](README.md) for people and agents using the project today. Keep shared guidance in `docs/` and component references beside the code. Link both from the docs index. Readers should be able to finish the task without opening working notes.
- Use [working notes](working/README.md) for collaboration between Jed and agents. Label proposals, skipped work and dated results. Keep the question, scope, acceptance criteria, review and evidence in the package. Record decisions and reasons in the decision log. Replace the handoff at each milestone instead of appending a recap. Keep [archived designs](../archive/README.md) with their original examples.
- When behaviour changes, update the current guide in the same change. Carry over what readers need to act, including examples, limits and failure behaviour. Leave the investigation in the package and link from there to the guide. Mark superseded instructions where readers might still follow them.

**Review for the reader’s task.** Can a newcomer find the answer, try it and recognise success or failure? Check examples against the current apps and verify links after moves. If a README or handoff takes more than a few hundred words, look for repeated background or a second task to link out to. Link to code, tests and configuration for implementation details. Keep essential warnings, complete references and recovery steps even when they need more space.
