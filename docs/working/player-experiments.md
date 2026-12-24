# Player experiments

The [first YouTube player](work-packages/002-youtube-player.md) combines browsing, recording discovery and listener choice. See the [handoff](implementation-plan.md) for the current status. The remaining ideas below are open experiments.

## Listen in a second app

Can a listener close the library manager, open a separate player in a fresh browser, enter their public handle and play a recording they saved?

Start with a read-only player for `music-data-test.bsky.social`. The player should work without signing in, running the manager or reading its local storage. Leave the public records untouched.

## Listening experience to try

Keep saves, edits and removals in the manager. Open the player on a summary of saved tracks, releases and artists. Try using each category as a starting point for a temporary playback queue.

- **Saved tracks.** Play all explicitly saved tracks. Check whether it's clear why saving *In Rainbows* alone doesn't add all its songs to this queue.
- **Album.** Play the chosen edition's tracks in order, including tracks the listener hasn't saved individually. Leave the library unchanged.
- **Artist.** Try the listener's saved tracks credited to that artist, or explore popular videos on the artist's YouTube channel. A saved artist may have no saved tracks. YouTube supports [sorting channel search results by views](https://developers.google.com/youtube/v3/docs/search/list), which can include interviews and multiple versions of a song. Decide whether an artist needs a play button after trying the simpler queues.

Try previous, next, shuffle and repeat across queues. Use *North Pier* to see what should happen when an item has no playable match. Keep that save visible whatever the queue does.

## MusicBrainz rate limits

The [public MusicBrainz API](https://musicbrainz.org/doc/MusicBrainz_API) limits each client application to one request per second across search, lookup and browse. The manager encountered repeated HTTP 503s during search. We haven't measured lookup or browse reliability. Even with every request succeeding, one lookup per item would take roughly 100 seconds for 100 saves.

Try loading the summary and building the saved tracks queue from AT Protocol records alone. Fetch extra metadata on demand, for example when opening an album. A release lookup can include its recordings. Compare the first visit with a repeat visit using cached metadata, then try with MusicBrainz unavailable. Record the request count, time to a usable view and what still works in each case.

Start the experiment with recorded responses and a small cache if needed. A cache helps repeated reads but leaves first visits exposed to the limit. Consider a [MusicBrainz mirror](https://musicbrainz.org/doc/Live_Data_Feed) if the player needs many uncached lookups to be useful. The hosting and refresh strategy is open.

## Original sequence and further experiments

Both players should work with the MCP server switched off. A reviewer can use it separately to compare the public saves with what the player shows.

1. **Browse the library.** Reconstruct the saved artists, releases and tracks from the public repository. Compare the result with the known examples. Then try adding artwork and opening *In Rainbows* to see a tracklist. Make it clear which tracks the listener explicitly saved. The library should still be browsable if a catalogue lookup fails.
2. **Listen to a saved track.** Try *Nude* with a video discovered from the saved recording's MusicBrainz relationships. Override it with a pasted YouTube link. Keep the playback choice local to the player. If the video is unavailable, the save should still be there.
3. **Try matching recordings.** Compare the studio and *From the Basement* performances of *Weird Fishes/Arpeggi* using samples. Can the player tell them apart? Can a listener correct a poor suggestion? Explore automatic matching only after trying playback with a known match.
4. **Try continuous playback.** Compare the saved tracks and album queues, then decide which controls and artist behaviour are worth pursuing.
5. **Compare with local playback.** Try the same saves with local files and compare what each player had to look up.

Browsing alone would make a useful first player demo. Listening history can wait.

## What should a second player remember?

Side A remembers a preferred YouTube video in one browser under the save's AT URI. A listener switching to another player can recover the library but would have to find those videos again. The [embed failures in package 002](work-packages/002-youtube-player.md#why-videos-failed) made two reasons for choosing a video worth distinguishing.

- **Finding a working copy.** If one upload is blocked and another plays the same recording, a second YouTube player could reuse that link. Another provider might already have a playable copy.
- **Choosing a different performance.** If the listener prefers *Nude* from *From the Basement*, should a second player look for that performance even when the saved studio recording plays?

One pasted link cannot tell another app which choice the listener made. What would the listener want to share, with which players, and how should a player respond if a previously working link stops playing? No portable preference format or storage location has been agreed.

## What would prove portability?

Try opening the same public library in a YouTube player and a local file player. Can both recognise what the listener saved and offer their own ways to play it without copying mappings between apps or editing the saves?

- **What can the listener browse?** For *In Rainbows*, identify what comes from the save and how each app finds artwork and chooses an edition for the tracklist. Keep explicit saves distinguishable from tracks discovered on the album.
- **Which recordings can the app find?** Compare a local file's tags with the saved recording. For YouTube, try [MusicBrainz recording links](https://musicbrainz.org/relationships/recording-url) where available and test a case with no link. A purchase link or an album page alone cannot establish which recording a player can play. Keep *North Pier* visible even if neither app can identify it.
- **Which version does the listener want to hear?** The [catalogue sample for Nude](../../apps/player/search/nude.test.json) includes the album recording, a music video and a live performance from *From the Basement*. Compare another player's choice with the live performance selected in Side A.

Build each player independently in this repository using the [Lexicon reference](../lexicons.md), [Lexicons](../../lexicons/uk/co/jedthompson/music/library/) and [examples](../../examples/library/) as the contract. Keep the manager's reader and the other player's implementation out of the build. Record where the contract left an implementer guessing.

Keep a short account of what the player learned from the saves, what it had to fetch or infer and where it guessed wrong. An album save identifies a release group across editions. Choosing a tracklist may require picking an edition. A recording ID alone doesn't tell us which YouTube video to play. Discuss concrete gaps before changing the shared format.
