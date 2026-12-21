# 002 · Independent YouTube player

**Milestone 2 · Agreed, in progress.** Local branch `codex/002-youtube-player`, starting at `bcce6266561c7f7e377a1acd649955dfcfde4de6`. Leave merging to Jed.

## Demo

Open a new player in a fresh browser with the manager and MCP server off. Enter `music-data-test.bsky.social`, browse the listener's saves and play a recording discovered via MusicBrainz. Choose a different YouTube video for that save, reopen the player and hear the preferred version. Clear it to return to discovery. Leave the public saves unchanged.

## Scope and acceptance

- Build an independent local browser app in `player/` using the [draft](../library.md), [Lexicons](../../lexicons/uk/co/jedthompson/music/library/) and [examples](../../examples/library/). Generate its own bindings. No dependencies on manager or MCP code, installs, services or storage. See the [player experiments](../player-experiments.md).
- Accept only the dedicated test handle. Resolve and verify its identity, page through the three public collections directly from its PDS and make AT URIs inspectable. Keep saves distinct from credits and release associations. Retain valid saves and distinguish partial or malformed reads from empty results.
- Browse from saves alone. On selecting a track, use any explicit local preference first. Otherwise look up its MusicBrainz recording URL relationships on demand. Rate limit, cache successful results and allow retry. Select a usable YouTube link automatically and offer alternatives when present. Require listener action to play in a visible YouTube embed. Explain the source of each selection.
- Offer an external YouTube search prefilled with credits and title, and a way to paste a video link, including when the track lacks an ID or discovery fails. Validate URLs and embed only extracted video IDs. Keep unavailable videos and failed lookups recoverable without losing saves or preferences.
- Let the listener set, change and clear a preferred video per save AT URI in this browser. Keep this choice separate from catalogue results. Support previously unseen tracks without code changes.
- No YouTube Data API searches, ranking, album enrichment, queues, sign-in, public writes, synced preferences or changes to existing apps or shared records.

## Verification

Run offline tests and a standalone build. Exercise examples, pagination, bad records, unknown tracks, missing, single and multiple matches, failed requests, unsafe links, playback errors, preference persistence and reset. Run root and MCP checks. Compare current AT URIs separately with the MCP demo. Try live discovery for *Nude* and *Windowlicker*, manual selection for *Under Pressure* and the unmatched *North Pier* case. Report what actually played separately from links found. Check the browser at desktop and narrow widths. Record independent review, fixes, demo steps and limits here.

## Try it locally

From the repository root with Node 26 and npm 12, run `npm --prefix player ci` then `npm --prefix player run dev`. Open [the player](http://127.0.0.1:5174/) with the manager and MCP server closed. Use `music-data-test.bsky.social`. The public library can change.

1. Select *Nude*. Try the video found through MusicBrainz. Paste [Radiohead's From the Basement performance](https://www.youtube.com/watch?v=b_jj9r4b5i4) as a preference. Reload, reopen the same save, then clear the preference.
2. Select *Windowlicker*. Check which videos MusicBrainz offers. If the service is busy, try again later or paste a link.
3. Select *Under Pressure*. Open the suggested YouTube search and paste a video link, for example [Queen and David Bowie's official video](https://www.youtube.com/watch?v=a01QQZyl-_I).
4. Find *North Pier*. Check that it is still a saved track even without a catalogue ID. Only Radiohead should appear under saved artists if the library still matches [the previous demo](001-library-mcp.md#live-demo).
