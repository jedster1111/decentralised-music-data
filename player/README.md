# Side A

A read-only YouTube player for the public saves of `music-data-test.bsky.social`. Use Node 26 LTS and npm 12 in this directory. The player generates its own bindings from the [shared Lexicons](../lexicons/uk/co/jedthompson/music/library/). Its offline tests use the [example saves](../examples/library/) and simulate the network and playback. No manager or MCP install is needed.

```sh
npm ci
npm run check
npm run dev
```

## Try it

1. Open [http://127.0.0.1:5174/](http://127.0.0.1:5174/) and submit the test handle. Inspect **AT URI** under any save. The three tabs count explicit saves only. **Refresh** rereads the public records.
2. Select a track. If there’s a video, press play in the visible YouTube player. A recording link can point to a different version or a video YouTube won’t play. Try another match or use **Search YouTube**.
3. Paste an HTTPS YouTube video or youtu.be link and choose **Use link** to preview it. Only **Prefer this video** stores the choice. Reopen the same address in the same browser profile and select that track again. Paste another link to replace the preference, or choose **Clear preference** to return to discovery.

## What leaves the browser

- Opening the library resolves the test handle through Bluesky, verifies the expected DID and primary handle with PLC Directory, then reads the advertised HTTPS PDS under `bsky.network`. Each collection is limited to ten pages of 100 records. Incomplete reads show a warning alongside the usable saves.
- Selecting a track without a preference sends its first top-level MusicBrainz recording ID, if present, to [MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API). The player offers distinct video IDs from active streaming links in response order. It shares successful lookups within the tab until reload. Requests start at least 1.1 seconds apart. Web Locks and local storage coordinate tabs where available. Retry failed requests manually.
- Selecting a video loads the [YouTube IFrame Player](https://developers.google.com/youtube/iframe_api_reference). External search links include the credited names and title. The player stores each preferred video ID under the save’s AT URI in local storage, plus timing for MusicBrainz requests. It never writes to the public repository.
