# Music library prototype

Can a listener close the app that saved their music and see the same library in an independently built reader, starting with just their handle or DID?

## Handoff

**Milestone 1 · Local browser complete.** [Run the browser](../README.md#run-the-local-library-browser) to explore the four saves. The [loader](../src/examples.ts) reads the example files. The [library code](../src/library.ts) validates each key and record against the generated Lexicons and searches the resulting array. An invalid example stops loading and reports the file. Writer rules such as rejecting whitespace-only titles remain separate from Lexicon validation.

**Verified locally.** Four tests passed, including rejection of a recording with no title. Type checking and the production build passed. In the browser, all four saves appeared, only *In Rainbows* showed a date, and *North Pier* expanded to show its key and JSON without a catalogue reference. Searching for Queen returned only *Bohemian Rhapsody*.

**Suggested next conversation · Read one listener's library from a PDS.** Start with a handle or DID, locate the listener's PDS and page through the three collections. Can the existing browser show the same saves after a fresh load? An empty collection can test connectivity, but we need actual records to check reconstruction. Discuss how to get them, including namespace and public visibility, before publishing anything.

**Still open.** No PDS reads, writes, relay events or independent client have been tested. The focus is individual library management. Network-wide analysis is for other tools.

## Design ideas to revisit when needed

These are starting points for discussion. Change the order, replace an approach or drop work as we learn. There is no need to settle the whole list before starting.

| Question | Current idea |
| --- | --- |
| How little infrastructure can we get away with? | Try the browser talking directly to the listener's Personal Data Server (PDS). |
| What should we call the collections? | Jed owns `jedthompson.co.uk`. One candidate is `uk.co.jedthompson.music.library.artist` and its siblings. Decide before publishing records because changing a collection changes its AT URIs. The existing `example.music.library` prefix is a placeholder. |
| Can a real account grant the access we need? | Try browser OAuth with a dedicated test account. Verify local sign-in and permissions on the chosen PDS. Discuss what will be public before writing any data. |
| Which interactions teach us most about the model? | Try manual saves, edits and removal. Inspect a save's URI and CID before and after correcting a catalogue match. Consider live MusicBrainz search if it helps test identification. |
| How small can the independent reader be? | Try a separate page that resolves a handle or DID and reads the three collections directly. It could be useful as soon as the first real save exists. |

## A possible demonstration

1. Save Radiohead, *In Rainbows*, *Bohemian Rhapsody* and *North Pier* to a test account. Leave *North Pier* unmatched.
2. Close the first app. Open the independent reader in a fresh browser profile and enter the listener's handle. Look for all four explicit saves without using an export, the first app's services or a catalogue lookup.
3. Remove *In Rainbows* in the first app. Refresh the reader and check that Radiohead and both recordings remain.

Record what the reader could reconstruct, any assumptions it had to make and any information the listener expected to see but couldn't recover. Use those findings to revisit the draft.
