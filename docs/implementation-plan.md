# Music library prototype

Can a listener close the app that saved their music and see the same library in an independently built reader, starting with just their handle or DID?

## Handoff

**Milestone 0 · Planning complete.** The repository contains a [library draft](library.md), [Lexicons](../lexicons/example/music/library/) and [four example saves](../examples/library/). No application has been built or tested against a PDS yet. The [decision notes](decisions.md) explain the scope we've agreed so far.

**Suggested next conversation · Project foundations.** Decide what the smallest useful first test looks like. One option is to validate the four examples against the Lexicons and show them in a minimal local app. Another is to investigate real account access first if that's the bigger uncertainty.

If we start with the examples, a useful checkpoint is a repeatable local check that accepts all four and catches a recording missing its title. Check that *North Pier* still displays without a catalogue ID and that only *In Rainbows* has a known save date. This would test our interpretation of the records. It wouldn't yet demonstrate portability.

## Design ideas to revisit when needed

These are starting points for discussion. Change the order, replace an approach or drop work as we learn. There is no need to settle the whole list before starting.

| Question | Current idea |
| --- | --- |
| How little infrastructure can we get away with? | Try a browser app talking directly to the listener's Personal Data Server (PDS). React, TypeScript, Vite and generated Lexicon types are candidates. |
| What should we call the collections? | Jed owns `jedthompson.co.uk`. One candidate is `uk.co.jedthompson.music.library.artist` and its siblings. Decide before publishing records because changing a collection changes its AT URIs. The existing `example.music.library` prefix is a placeholder. |
| Can a real account grant the access we need? | Try browser OAuth with a dedicated test account. Verify local sign-in and permissions on the chosen PDS. Discuss what will be public before writing any data. |
| Which interactions teach us most about the model? | Try manual saves, edits and removal. Inspect a save's URI and CID before and after correcting a catalogue match. Consider live MusicBrainz search if it helps test identification. |
| How small can the independent reader be? | Try a separate page that resolves a handle or DID and reads the three collections directly. It could be useful as soon as the first real save exists. |

## A possible demonstration

1. Save Radiohead, *In Rainbows*, *Bohemian Rhapsody* and *North Pier* to a test account. Leave *North Pier* unmatched.
2. Close the first app. Open the independent reader in a fresh browser profile and enter the listener's handle. Look for all four explicit saves without using an export, the first app's services or a catalogue lookup.
3. Remove *In Rainbows* in the first app. Refresh the reader and check that Radiohead and both recordings remain.

Record what the reader could reconstruct, any assumptions it had to make and any information the listener expected to see but couldn't recover. Use those findings to revisit the draft.
