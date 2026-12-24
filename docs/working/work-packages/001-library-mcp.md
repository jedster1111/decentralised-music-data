# 001 · Ask an agent about a music library

**Milestone 1 · Complete.** Implemented and independently reviewed on `codex/001-library-mcp`, starting from `59d4319462188f61aecb4ba8d0074871e5284d66`. Merged into local `main` with Jed's approval.

## Demo

With the manager closed, connect an agent to a local Music Library MCP server. Ask it about `music-data-test.bsky.social`.

> Which artists have I saved? Which other artists appear in the credits of my saved tracks?

Then ask the same agent to show the public record addresses supporting its answer. A listener can understand the distinction and a reviewer can check it against a player later.

## Scope

Start with one read-only tool, `get_library(handle)`. For this milestone, accept only the dedicated public test account `music-data-test.bsky.social`. Return structured artist, release and track saves with their AT URIs. Preserve credits, catalogue references and missing optional fields. Make incomplete reads visible to the caller.

Read directly from the listener's PDS using the [library definitions](../../lexicons.md#record-types), [Lexicons](../../../lexicons/uk/co/jedthompson/music/library/) and [examples](../../../examples/library/). Keep the server independently buildable. Use the public contract to implement the reader without importing the manager's code or generated bindings. No sign-in, write tools, catalogue searches or playback.

## How to verify

- Use the four example saves in an offline test. Radiohead is the only explicitly saved artist. Queen and The Tide Tables are credited on tracks. *North Pier* remains visible without a catalogue ID.
- Put a valid save on a second page. Simulate a failed page and a malformed record, including a track with a whitespace-only title. A caller must be able to distinguish a complete empty library from missing data.
- Exercise tool discovery and invocation with an MCP client against offline fixtures. Document the server's own build and test commands. Run those and the root `npm run check`, which currently covers the manager.
- Connect through an MCP client, discover the tool and run the demo against the public test account. Compare its returned addresses with the current public records. The live contents can differ from the examples.
- Ask a separate reviewer to check the results against the public contract. Record findings, fixes, how to run the demo, what the agent answered, which checks passed and any uncertainty. Distinguish live checks from offline tests.

## Try it locally

From the repository root with Node 26 and npm 12, run `npm --prefix mcp ci`, then `npm --prefix mcp run check`. Run `npm --prefix mcp run demo` to see the live result. To ask the questions above in a chat, [configure a local MCP client](../../../mcp/README.md) to launch `node` with the absolute path to `mcp/dist/index.js`.

## Live demo

On 21 December 2026 the [demo client](../../../mcp/demo.mjs) discovered only `get_library`. The tool returned `complete: true`, no issues and eight saves. For a second check, an MCP client launched a standalone build over stdio outside the manager. All eight AT URIs and full record values matched separate `listRecords` requests to the account's PDS with a page size of two.

**Agent answer.** You saved **Radiohead** as an artist. They also appear on *Nude*. The other artists credited on your tracks are **Aphex Twin**, **Queen**, **David Bowie** and **The Tide Tables**. *Under Pressure* credits Queen and David Bowie separately. Noah and the Whale appear on a saved release only. David Bowie and The Tide Tables are credited by name without an artist ID.

| Evidence | Public AT URI |
| --- | --- |
| Radiohead · explicit save | `at://did:plc:jjo5byrotxycqwottwh2tlfd/uk.co.jedthompson.music.library.artist/3n525uouti22z` |
| *Nude* · Radiohead | `at://did:plc:jjo5byrotxycqwottwh2tlfd/uk.co.jedthompson.music.library.track/3n555d6fcu226` |
| *Windowlicker* · Aphex Twin | `at://did:plc:jjo5byrotxycqwottwh2tlfd/uk.co.jedthompson.music.library.track/3n56q2gqsc22n` |
| *Under Pressure* · Queen & David Bowie | `at://did:plc:jjo5byrotxycqwottwh2tlfd/uk.co.jedthompson.music.library.track/3n54xzbu56k2l` |
| *Bohemian Rhapsody* · Queen | `at://did:plc:jjo5byrotxycqwottwh2tlfd/uk.co.jedthompson.music.library.track/3n525uouti42z` |
| *North Pier* · The Tide Tables | `at://did:plc:jjo5byrotxycqwottwh2tlfd/uk.co.jedthompson.music.library.track/3n525uouti32z` |
| *In Rainbows* · Radiohead | `at://did:plc:jjo5byrotxycqwottwh2tlfd/uk.co.jedthompson.music.library.release/3n525uouti52z` |
| *Peaceful, the World Lays Me Down* · Noah and the Whale | `at://did:plc:jjo5byrotxycqwottwh2tlfd/uk.co.jedthompson.music.library.release/3n54ut5v3ss2l` |

## Findings

- **Manager validation.** I called the manager's `readSave` offline with an artist name, release title and track title each set to `"   "`. All three passed. Empty strings failed. The Lexicons require a minimum length of one, while the draft requires [nonblank display text](../../lexicons.md#fields). A reader that follows the draft must flag these saves as invalid, so the manager and server can report different totals. The manager and shared record format are unchanged.
- **Account resolution.** Initial review found that a later alias could override an earlier handle and only relative service IDs worked. The reader now checks the first valid handle and accepts relative or DID-qualified PDS service IDs, following the [AT Protocol DID rules](https://atproto.com/specs/did#did-documents).
- **Save dates.** The independent reviewer found that the generated validator accepted `2026-02-31T12:01:00Z`. The manager accepted it in all three collections too. The server now checks the calendar date. The reviewer confirmed that the bad record makes the result incomplete while a valid leap-day save keeps its original time zone offset.

## Offline verification

- The server build and all 13 tests passed with `npm --prefix mcp run check`. They also passed after a separate `npm ci` in a temporary copy with only the server, shared Lexicons and examples. The in-memory MCP client exercised discovery, invocation, restricted input, empty results, partial failures, pagination and duplicate addresses. Prettier passed and no handwritten MCP function scored above 10 for complexity.
- The manager's `npm run check` passed all 131 tests and its production build. The independent reviewer reran the server tests, checked the demo and evidence table, and reported no remaining findings.

**Limits.** The live checks used SDK clients. Jed's own chat client setup remains untested. Public saves can change between requests. The [server limits](../../../mcp/README.md#interpreting-a-result) bound requests to the test account, ten pages per collection and twenty seconds overall. If the artist read is incomplete, a missing artist save cannot establish that the artist appears only in credits.

**Follow-up discussion.** Jed asked whether every tool call reloads the library. Each invocation [reads the three collections in parallel](../../../mcp/src/library.ts) and [follows each cursor](../../../mcp/src/repository.ts). The server keeps no library cache between calls. We discussed Tap for maintaining a mirror. The eight-save demo leaves open how long a large library would take to fetch and how much of the agent's context the result would consume.
