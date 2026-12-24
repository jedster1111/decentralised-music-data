# 002 · Independent YouTube player

> The standalone player below was folded into [Player](../../../README.md#try-it-without-signing-in) in 006. The old commands apply to the earlier branch.

**Milestone 2 · Complete.** Implemented and independently reviewed on `codex/002-youtube-player`, starting at `bcce6266561c7f7e377a1acd649955dfcfde4de6`. Merged into local `main` with Jed's approval.

## Demo

Open a new player in a fresh browser with the manager and MCP server off. Enter `music-data-test.bsky.social`, browse the listener's saves and play a recording discovered via MusicBrainz. Choose a different YouTube video for that save, reopen the player and hear the preferred version. Clear it to return to discovery. Leave the public saves unchanged.

## Scope and acceptance

- Build an independent local browser app in `player/` using the [library definitions](../../lexicons.md#record-types), [Lexicons](../../../lexicons/uk/co/jedthompson/music/library/) and [examples](../../../examples/library/). Generate its own bindings. No dependencies on manager or MCP code, installs, services or storage. See the [player experiments](../player-experiments.md).
- Accept only the dedicated test handle. Resolve and verify its identity, page through the three public collections directly from its PDS and make AT URIs inspectable. Keep saves distinct from credits and release associations. Retain valid saves and distinguish partial or malformed reads from empty results.
- Browse from saves alone. On selecting a track, use any explicit local preference first. Otherwise look up its MusicBrainz recording URL relationships on demand. Rate limit, cache successful results and allow retry. Select a usable YouTube link automatically and offer alternatives when present. Require listener action to play in a visible YouTube embed. Explain the source of each selection.
- Offer an external YouTube search prefilled with credits and title, and a way to paste a video link, including when the track lacks an ID or discovery fails. Validate URLs and embed only extracted video IDs. Keep unavailable videos and failed lookups recoverable without losing saves or preferences.
- Let the listener set, change and clear a preferred video per save AT URI in this browser. Keep this choice separate from catalogue results. Support previously unseen tracks without code changes.
- No YouTube Data API searches, ranking, album enrichment, queues, sign-in, public writes, synced preferences or changes to existing apps or shared records.

## Verification

Run offline tests and a standalone build. Exercise examples, pagination, bad records, unknown tracks, missing, single and multiple matches, failed requests, unsafe links, playback errors, preference persistence and reset. Run root and MCP checks. Compare current AT URIs separately with the MCP demo. Try live discovery for *Nude* and *Windowlicker*, manual selection for *Under Pressure* and the unmatched *North Pier* case. Report what actually played separately from links found. Check the browser at desktop and narrow widths. Record independent review, fixes, demo steps and limits here.

## Try it locally

From the repository root with Node 26 and npm 12, run `npm --prefix player ci` then `npm --prefix player run dev`. Open [the player](http://127.0.0.1:5174/) with the manager and MCP server closed. Use `music-data-test.bsky.social`. The public library can change.

1. Select *Windowlicker*. Press play on the first match. Try the second and switch back. If MusicBrainz is busy, retry later or paste a link.
2. Select *Nude*. Try the video found through MusicBrainz. Paste [Radiohead's From the Basement performance](https://www.youtube.com/watch?v=b_jj9r4b5i4), choose **Use link**, press play and choose **Prefer this video**. Reload, reopen the same save, then choose **Clear preference**.
3. Select *Under Pressure*. Open the suggested YouTube search and paste a video link, for example [Queen and David Bowie's official video](https://www.youtube.com/watch?v=a01QQZyl-_I).
4. Find *North Pier*. Check that it is still a saved track even without a catalogue ID. Only Radiohead should appear under saved artists if the library still matches [the previous demo](001-library-mcp.md#live-demo).

## Live browser results · 21 December 2026

The MCP demo exited before opening Side A. All eight AT URIs inspected in the browser matched its separate complete result, including one saved artist, two releases and five tracks. *Under Pressure* credited Queen and David Bowie separately. The manager stayed closed throughout.

| Save | What happened |
| --- | --- |
| Windowlicker | MusicBrainz supplied two candidates. The first (`go6-MliYCAs`) played. YouTube rejected the second (`5ZT3gTu4Sjw`). Switching back worked. A later lookup returned HTTP 503 twice. Manual retry recovered both links and playback progressed from 0:00 to 0:02. |
| Nude | YouTube reported the MusicBrainz candidate (`BbWBRnDK_AE`) unavailable. The pasted *From the Basement* performance reached 0:12. The preferred video reappeared after reload. Clearing it restarted discovery. |
| Under Pressure | No matching YouTube relationship. **Search YouTube** opened results for “Queen & David Bowie Under Pressure”. The official video and two other pasted choices were unavailable in the embed. |
| Bohemian Rhapsody | MusicBrainz found a candidate but YouTube reported the video unavailable. |
| North Pier | The save stayed visible with search and paste available despite having no recording ID. |

Playback evidence came from the video and elapsed time in the in-app browser. We did not check speaker output, listen to whole tracks or prove recording equivalence. The 375-pixel layout fit the screen with a 290 × 200 embed. We did not publish a new save. An unfamiliar recording was tested offline.

## Why videos failed

Side A displays one message for embed errors and timeouts. A temporary local page repeated the eight video loads with the same player settings and displayed the IFrame API error codes. The two videos that played in the demo showed play controls. The other six returned [YouTube error 150](https://developers.google.com/youtube/iframe_api_reference#onError), which means embedded playback was disallowed.

The second *Windowlicker* video explicitly reported an [age restriction](https://support.google.com/youtube/answer/2802167). The studio *Nude* link, all three *Under Pressure* choices and the *Bohemian Rhapsody* candidate gave no more specific explanation. These results describe this browser and these videos. They do not establish whether the same videos play on YouTube itself or how often other libraries would encounter restrictions.

Jed considered this sufficient for the proof of concept. Remembering a usable alternative can save the listener repeated manual searches. We left [what should carry over to another player](../player-experiments.md#what-should-a-second-player-remember) open.

## Review and checks

- Restrict automatic matches to active streaming relationships. A YouTube URL on a different relationship could refer to a sample. Only the first top-level MusicBrainz recording ID is queried. Other catalogue IDs and credits stay separate from this choice.
- An earlier lookup error could survive a pasted preference and reappear after clearing it even when discovery succeeded with no matches. A failing regression test reproduced this. The player now replaces the previous result on success.
- The independent reviewer also found that selecting a lower track could leave the player offscreen. Reproduced at 1040 × 410. The player now scrolls into view when necessary. Retesting showed the selected heading and keyboard focus outline.
- The reviewer confirmed both fixes and found no remaining blockers. A clean temporary copy containing the player, Lexicons and examples passed `npm ci --offline` and `npm run check` including the production build, 36 tests and formatting. The manager's ESLint configuration reported no player warnings at complexity 10. Root `npm run check` passed 131 tests and the build. `npm --prefix mcp run check` passed 13 tests and the build.
- Cross-tab rate limiting remains unverified in a real browser. Discovery caches successful responses until reload. Large libraries, other accounts and other browser profiles were outside this test.

**Clean checkout check.** The root runner also discovered the 36 player tests once they were present. Running it after building the player masked a failure in a fresh checkout where only the manager had generated its bindings. After scoping root test discovery to `src/` and `scripts/`, the manager's 131 tests and production build passed both in the working tree and in a clean copy with only the root install. The separate player check still passed all 36 tests.
