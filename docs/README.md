# Music data documentation

[Try the public library](../README.md#try-it-without-signing-in) without signing in, or [run Player and Artist locally](../README.md#run-player-and-artist). Changes made with the two test accounts are public.

## Current guides for people and agents

| If you want to… | Start here |
| --- | --- |
| See how a saved track follows a publisher’s new link | [Architecture diagrams and the journey of a track](architecture.md) |
| Understand what we host and how changes go live | [Hosting and deployment](hosting.md) |
| Check a release or maintain the cluster | [Operator guide](../hosting/README.md) |
| Read or write a music record | [Lexicon reference](lexicons.md) with [JSON schemas](../lexicons/uk/co/jedthompson/music/) and [example records](../examples/) |
| Search for publishers in Player | [Run Catalogue locally](running-catalogue.md) with a live feed or a saved index |
| Look up an artist and a release from another client | [Catalogue HTTP API](../apps/catalogue/api.md) with a PowerShell walkthrough |
| Ask an agent about a listener’s public saves | [Music Library MCP server](../mcp/README.md) |
| Try a distributor change with fictional records and local audio | [North Pier simulations](../demos/north-pier/README.md) |
| Check a change locally | [Development checks](development.md#development-checks) and [reader comparisons](../interop/) |

## Planning a change?

[Working notes](working/README.md) are for Jed and agents collaborating on the prototype. They include proposals and results from earlier versions. Use the guides above for current behaviour. Follow the [development guide](development.md) for code changes and the [writing guide](writing-documentation.md) for documentation.
