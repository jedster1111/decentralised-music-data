# Music library prototype

## Next experiment · Listen in a second app

Can a listener close the library manager, open a separate player in a fresh browser, enter their public handle and play a recording they saved?

Start with a read-only player for `music-data-test.bsky.social`. The player should work without signing in, running the manager or reading its local storage. Leave the public records untouched.

## Suggested order

1. **Browse the library.** Reconstruct the saved artists, releases and tracks from the public repository. Compare the result with the known examples. Then try adding artwork and opening *In Rainbows* to see a tracklist. Make it clear which tracks the listener explicitly saved. The library should still be browsable if a catalogue lookup fails.
2. **Listen to a saved track.** Try a visible YouTube embed with a manually checked video for *Nude* or *Bohemian Rhapsody*. Keep the playback choice local to the player. If the video is unavailable, the save should still be there.
3. **Try matching recordings.** Compare the studio and *From the Basement* performances of *Weird Fishes/Arpeggi* using samples. Can the player tell them apart? Can a listener correct a poor suggestion? Explore automatic matching only after trying playback with a known match.

Browsing alone would make a useful first demo. A queue, shuffle, listening history and other playback sources can wait.

## What would prove portability?

Use the [library draft](library.md), [Lexicons](../lexicons/uk/co/jedthompson/music/library/) and [examples](../examples/library/) as the contract. An independent reader would test whether those explain enough to build another app. Reusing the manager's reader would get to playback sooner but leave that question open. Settle this choice before implementation and record which code was shared.

Keep a short account of what the player learned from the saves, what it had to fetch or infer and where it guessed wrong. An album save identifies a release group across editions. Choosing a tracklist may require picking an edition. A recording ID alone doesn't tell us which YouTube video to play. Discuss concrete gaps before changing the shared format.

## Starting point

- **Local examples.** Radiohead, *In Rainbows*, Queen's *Bohemian Rhapsody* and *North Pier* by The Tide Tables. *North Pier* has no catalogue ID and should remain visible even without a playback match.
- **Last verified public library.** A lookup by handle after the browser save found those four items plus Radiohead's *Nude* from *In Rainbows*. Check the live contents again when trying the player. No seeding or migration is needed.
- **Existing manager.** The UI requires the test account. Earlier browser checks verified anonymous repository reads by handle and DID. The existing publisher and reader share validation code. No separate player has been built.
- **Latest offline check.** `npm run check` passed all 131 tests and the production build. This covered the manager. No live services were tested during this handoff.

See the [manager history](library-manager-history.md) for prior experiments and the [decision notes](decisions.md) for the reasons behind the current design.

## Deferred · A hosted personal library

Hosting and broader account access can proceed separately from the player. The deployment workflow, hosted OAuth metadata and production catalogue search are in place. The hosted journey remains unverified.

1. **Verify GitHub Pages.** GitHub saved the custom domain and uses [GitHub Actions](../.github/workflows/check.yml) to deploy `dist/` after checks pass on `main`. Check deployment, DNS and HTTPS at `https://music.jedthompson.co.uk/`. Confirm public `/client-metadata.json` returns HTTP 200 and `application/json` without redirects.
2. **Test with the dedicated account first.** Verify hosted sign-in, live search and repository operations. Agree on a test item with Jed before making public changes.
3. **Before widening access**, check MusicBrainz identification expectations and revisit the [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). Forcing Zod 4 broke OAuth error handling in the December dependency review. Exposure to oversized arrays remains uncertain.
4. **Support other listeners.** Use the authenticated account’s DID throughout, including [publication](../src/library/publishSave.ts) and [write verification](../src/library/writeChecks.ts). Test switching accounts and ensure pending operations cannot affect another listener. Explain public visibility before the first save. Keep seed and migration scripts restricted to the test account.
5. **Verify the full journey.** From the deployed URL, sign in with another account, search, save a track, close the browser, return and find it, change its release and remove it. Check live artist and release searches and permissions too. Record what was verified against the live services.
