# 001 · Ask an agent about a music library

**Milestone 1 · Read-only MCP server.** In progress on local branch `codex/001-library-mcp`, starting from `59d4319462188f61aecb4ba8d0074871e5284d66` on `main`.

## Demo

With the manager closed, connect an agent to a local Music Library MCP server. Ask it about `music-data-test.bsky.social`.

> Which artists have I saved? Which other artists appear in the credits of my saved tracks?

Then ask the same agent to show the public record addresses supporting its answer. A listener can understand the distinction and a reviewer can check it against a player later.

## Scope

Start with one read-only tool, `get_library(handle)`. For this milestone, accept only the dedicated public test account `music-data-test.bsky.social`. Return structured artist, release and track saves with their AT URIs. Preserve credits, catalogue references and missing optional fields. Make incomplete reads visible to the caller.

Read directly from the listener's PDS using the [library draft](../library.md), [Lexicons](../../lexicons/uk/co/jedthompson/music/library/) and [examples](../../examples/library/). Keep the server independently buildable. Use the public contract to implement the reader without importing the manager's code or generated bindings. No sign-in, write tools, catalogue searches or playback.

## How to verify

- Use the four example saves in an offline test. Radiohead is the only explicitly saved artist. Queen and The Tide Tables are credited on tracks. *North Pier* remains visible without a catalogue ID.
- Put a valid save on a second page. Simulate a failed page and a malformed record, including a track with a whitespace-only title. A caller must be able to distinguish a complete empty library from missing data.
- Exercise tool discovery and invocation with an MCP client against offline fixtures. Document the server's own build and test commands. Run those and the root `npm run check`, which currently covers the manager.
- Connect through an MCP client, discover the tool and run the demo against the public test account. Compare its returned addresses with the current public records. The live contents can differ from the examples.
- Ask a separate reviewer to check the results against the public contract. Record findings, fixes, how to run the demo, what the agent answered, which checks passed and any uncertainty. Distinguish live checks from offline tests.
