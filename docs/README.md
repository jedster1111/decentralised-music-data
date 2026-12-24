# Music data documentation

[Try the public library](../README.md#try-it-without-signing-in) without signing in, or [run Player and Artist locally](../README.md#run-player-and-artist). Changes made with the two test accounts are public.

## Guides and references

| If you want to… | Start here |
| --- | --- |
| See how a saved track follows a publisher’s new link | [Architecture diagrams and the journey of a track](architecture.md) |
| Understand what runs in London and how a change goes live | [Hosting and deployment](hosting.md) |
| Check a release or maintain the cluster | [Operator guide](../hosting/README.md) |
| Read or write a music record | [Lexicon reference](lexicons.md) with [JSON schemas](../lexicons/uk/co/jedthompson/music/) and [example records](../examples/) |
| Search for publishers in Player | [Run Catalogue locally](running-catalogue.md) with a live feed or a saved index |
| Look up an artist and a release from another client | [Catalogue HTTP API](catalogue-api.md) with a PowerShell walkthrough |
| Ask an agent about a listener’s public saves | [Music Library MCP server](../mcp/README.md) |

## Working on the prototype

Keep guides and references here in `docs/` aligned with the code. Put proposals, decisions, work packages and handoffs in [`docs/working/`](working/README.md). When an experiment changes how the apps work, update the relevant guide so readers can follow it without the experiment notes.

The [development checks](../README.md#keep-changes-readable) cover both browser apps. [Interoperability tests](../interop/) compare clients, and the [North Pier simulations](../demos/north-pier/README.md) let you try a distributor change with local audio.
