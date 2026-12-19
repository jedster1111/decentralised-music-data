# Music library prototype

Can a listener close the app that saved their music and see the same library in an independently built reader, starting with just their handle or DID?

## Handoff

**Milestone 2A · Public reads working.** [Run the browser](../README.md#run-the-local-library-browser) and load a handle or DID. The [identity resolver](../src/identity.ts) checks handles against the DID document. The [reader](../src/repository.ts) pages through the three collections directly on the PDS. It uses the same validators and search as the local examples. A bad record produces a warning and a failed page stops the load.

**Verified.** In the browser, both `bsky.app` and `did:plc:z72i7hdynmk6r22z27h6tvur` reached `https://puffball.us-east.host.bsky.network` and returned three empty collections without signing in. All ten tests passed, as did type checking and the production build. [Simulated responses](../src/reader.test.ts) covered the four saves across multiple pages, invalid records, identity checks, web DIDs and failed reads.

**Next experiment.** Jed plans to create a dedicated Bluesky account. Check its public handle, then switch the placeholder Lexicons, examples and tests to the agreed testing namespace before any writes. Review the four example saves and how to publish them with Jed. Once published, try a fresh load by handle and DID and compare the results with the local examples.

**Still open.** No live populated library, live web DID, other hosting provider, writes or independent reader have been tested. The browser relies on cross-origin access and trusts the PDS responses.

## Design ideas to revisit when needed

These are starting points for discussion. Change the order, replace an approach or drop work as we learn. There is no need to settle the whole list before starting.

| Question | Current idea |
| --- | --- |
| How little infrastructure can we get away with? | Try the browser talking directly to the listener's Personal Data Server (PDS). |
| Can a real account grant the access we need? | Try browser OAuth with a dedicated test account. Verify local sign-in and permissions on the chosen PDS. Discuss what will be public before writing any data. |
| Which interactions teach us most about the model? | Try manual saves, edits and removal. Inspect a save's URI and CID before and after correcting a catalogue match. Consider live MusicBrainz search if it helps test identification. |
| How small can the independent reader be? | Try a separate page that resolves a handle or DID and reads the three collections directly. It could be useful as soon as the first real save exists. |

## A possible demonstration

1. Save Radiohead, *In Rainbows*, *Bohemian Rhapsody* and *North Pier* to a test account. Leave *North Pier* unmatched.
2. Close the first app. Open the independent reader in a fresh browser profile and enter the listener's handle. Look for all four explicit saves without using an export, the first app's services or a catalogue lookup.
3. Remove *In Rainbows* in the first app. Refresh the reader and check that Radiohead and both recordings remain.

Record what the reader could reconstruct, any assumptions it had to make and any information the listener expected to see but couldn't recover. Use those findings to revisit the draft.
