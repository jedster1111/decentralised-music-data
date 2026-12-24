# Run Catalogue locally

Tap streams public music records to Catalogue, which indexes them in SQLite. You can search the index without signing in or running either frontend.

For every [HTTP walkthrough](../apps/catalogue/api.md#follow-a-release) in this local guide, use `$base = 'http://127.0.0.1:8787'`. The public URL reads a different index.

Run commands at the repository root with Node.js 26 LTS and npm 12. Run `npm ci` once per checkout. Choose one setup at a time on port 8787.

- **Live test.** [Run the built image](#run-the-built-image) with Docker Desktop, Linux containers and internet access. The proxy restricts which publishers it can reach.
- **Existing SQLite file.** [Serve a snapshot](#serve-a-snapshot) without Docker or live updates.
- **Development.** [Discover publishers](#discover-publishers) or [track one publisher](#track-one-publisher) with Docker and a local Node process. These modes lack the image trial’s proxy and resource limits.

**Tap downloads continuously** in every live mode. One local sample measured about 3.9 MB/s. Stop Tap promptly. Connections can stall while Catalogue still answers from its index.

## Run the built image

Build locally on Linux containers. Choose an unused project name in place of `trial` throughout. The first command installs the locked dependencies in the builder. The second runs an offline smoke test with no host ports, checkout mount or external network. The last two prepare the trial proxy and the pinned official Tap image.

```sh
docker build -f docker/catalogue.Dockerfile -t music-008b-catalogue .
node scripts/checkCatalogueImage.js
docker build -f docker/catalogue.Dockerfile --target proxy -t music-008b-proxy .
docker compose -p trial -f compose.catalogue.yaml pull tap
```

[This Compose project](../compose.catalogue.yaml) publishes only Catalogue on loopback. Tap follows [profile discovery](../compose.discovery.yaml) with replay off. The [trial proxy](../scripts/tapProxy.js) permits HTTPS tunnels only to the relay, PLC directory, test handle and current publisher PDS. Another repository on the same host may appear. Publishers on other hosts can be missed, including the band if it moves.

**Stop promptly** to limit relay traffic. Start all three services, then [check the local API](../apps/catalogue/api.md#follow-a-release) or [browse in Player](#browse-in-player). Allow time for discovery.

```sh
docker compose -p trial -f compose.catalogue.yaml up -d --pull never
```

To restart just Catalogue, use `docker compose -p trial -f compose.catalogue.yaml restart catalogue`. Repeat the lookup. Stop the feed with the same project name.

```sh
docker compose -p trial -f compose.catalogue.yaml down
```

This keeps both volumes. Restart with the same project name only if no edits could have been missed while Tap was off. Otherwise rebuild with a fresh name for both volumes. To serve the existing index read-only without Tap, run the container below. Substitute your project name in `trial_index`. Stop with Ctrl+C.

```sh
docker run --rm --read-only --cap-drop ALL -e CATALOGUE_HOST=0.0.0.0 -p 127.0.0.1:8787:8787 -v trial_index:/data:ro music-008b-catalogue serve /data/catalogue.sqlite
```

### Operation

- The image runs as UID and GID 10001. Pass `discover`, `start`, `serve`, `list` or `get` and the SQLite path, plus the AT URI for `get`. Only the live modes need a writable directory for the database and journal. Give each service its own volume with one writer. Keep the volumes together and rebuild both if data might be missing. SIGTERM and Ctrl+C stop ingestion and close the server and index.
- A one-shot container without network access sets ownership of the Tap volume. Tap itself runs as UID and GID 10001 with a 512 MiB memory limit. Keep Tap internal. The local feed deliberately skips replay, so a stalled connection may require rebuilding the pair.
- Defaults are `CATALOGUE_HOST=127.0.0.1`, `CATALOGUE_PORT=8787`, `CATALOGUE_TAP_URL=http://127.0.0.1:2480` and `CATALOGUE_PLAYER_ORIGIN=http://127.0.0.1:5174`. For a container listener set the host to `0.0.0.0`. Choose a TCP port from 1 to 65535. Supply exact HTTP or HTTPS origins without credentials, paths or trailing slashes.
- Check [health, readiness and feed](../apps/catalogue/api.md#operator-checks) independently. A disconnected or blocked consumer serves the last committed records. A healthy channel says nothing about the upstream relay. While the trial runs, execute the following twice a few seconds apart. An advancing firehose cursor with no music deliveries is normal. Investigate a stationary cursor or absent relay before trusting freshness.

```sh
docker compose -p trial -f compose.catalogue.yaml exec -T catalogue /node -e "fetch('http://tap:2480/stats/cursors').then(r=>r.json()).then(x=>console.log(x.firehose))"
```

## Browse in Player

With Catalogue running, start the apps with `npm run dev` in another terminal if they’re not already open.

1. Open [Player with Catalogue](http://127.0.0.1:5174/?catalogue). If signed out, choose **Open public library**.
2. Expand **Artist catalogue**, enter **tide** and choose **Search Catalogue**. Select **The Tide Tables** and open *North Pier (Single)*. Compare the recording address with the HTTP result.
3. Open *Windowlicker (005 test release)*. The Tide Tables published it. Aphex Twin gets both the release and recording credits.

By default, [local Player](http://127.0.0.1:5174/) reads singles directly from The Tide Tables’ repository. The standard Player build (`npm run build`) does the same. In development, `?catalogue` selects `http://127.0.0.1:8787`. Setting `VITE_CATALOGUE_URL` to a service origin before starting Player overrides this and enables Catalogue even without the flag.

The [cluster build](hosting/releases.md#browser-images) always uses `https://catalogue.jedthompson.co.uk`, including after sign-in and reload. Both production builds ignore the development options. The [public API](../apps/catalogue/api.md#requests) allows browser reads only from `https://music.jedthompson.co.uk`. Use the local API for browser testing on loopback.

### Publish a single and save it

**Both actions create public records**, even when running locally. Use the [two test accounts](../README.md#run-player-and-artist).

The default local setup reads singles directly from the band’s account. To test discovery through the index instead, [start the isolated services](#run-the-built-image) before publishing. A snapshot won’t pick up new releases.

Publish a single in [Artist](http://127.0.0.1:5180/) as The Tide Tables. Sign in to [Player](http://127.0.0.1:5174/) as the listener. If you’re using the index, reopen [Player with Catalogue](http://127.0.0.1:5174/?catalogue) after sign-in. Refresh the band’s releases and save the track.

In either setup, if you change the streaming link in Artist, [the same save follows the edit](architecture.md#what-happens-when-you-save-a-track), even before the index catches up. If a preferred YouTube video takes precedence, choose **Clear preference** to try the publisher’s link.

## Discover publishers

For development with Docker Desktop and Linux containers, start with an unused Compose project name and SQLite filename. The project owns Tap's volume. Keep the volume and file together for future runs. Run one Tap instance (port 2480) and one Catalogue server (port 8787) at a time.

```sh
docker compose -p music-demo -f compose.yaml -f compose.discovery.yaml up --wait
npm run catalogue -- discover .catalogue/demo.sqlite
```

The [discovery settings](../compose.discovery.yaml) ask Tap to find repositories by music profile. Catalogue creates the database and starts the HTTP API while records arrive. Keep this terminal open.

Open [artist search](http://127.0.0.1:8787/artists?q=tide) and look for **The Tide Tables**. In another terminal, [follow the release in PowerShell](../apps/catalogue/api.md#follow-a-release) to check that *North Pier (Single)* and its recording have both arrived. Retry after a few seconds if anything is missing. An empty result only describes this index.

### Stop the live feed

For `music-demo`, press Ctrl+C to stop Catalogue. Tap keeps receiving traffic until you stop it too. This command preserves the volume and the SQLite file.

```sh
docker compose -p music-demo -f compose.yaml -f compose.discovery.yaml down
```

## Serve a snapshot

With Tap off, serve the existing file read-only. The same [HTTP API](../apps/catalogue/api.md) works without fetching new records. Stop with Ctrl+C.

```sh
npm run catalogue -- serve .catalogue/demo.sqlite
```

**Private diagnostics.** These commands read [stored records](../apps/catalogue/index.ts), including records the [HTTP API](../apps/catalogue/api.md#requests) hides after deactivation. Keep raw output and old snapshots private. Use `list` for addresses and CIDs or `get` for a complete record.

```sh
npm run catalogue -- list .catalogue/demo.sqlite
npm run catalogue -- get .catalogue/demo.sqlite at://did:plc:ghxhnq7kuk2yazw23k3tnoau/uk.co.jedthompson.music.catalogue.recording/3n5c54naqvk2l
```

## Restart or rebuild

For the development commands with a separate SQLite file, keep the Compose project and file together. The [image trial](#run-the-built-image) keeps both stores in Docker instead.

- **Restart** with the same startup commands and names to follow new changes. Stop `serve` first. If Tap is still running, repeat only the Catalogue command to receive queued events.
- **Rebuild** if either copy is missing or a change may have happened while Tap was off. [Tap skips the relay backlog](../compose.yaml). Stop both processes, then [repeat discovery](#discover-publishers) with a new project and file, such as `music-next` and `.catalogue/next.sqlite`. Use the new project name when stopping Tap too.

An old Tap volume may have no events left for a blank index. An old index may ignore events from a new volume because event numbers start again. Keep `npm run observe:tap` on a separate volume too. It can consume events meant for Catalogue.

## Track one publisher

To follow only [The Tide Tables](../shared/catalogue.ts), use a separate pair with the base Compose file and `start`. Stop any previous run first.

```sh
docker compose -p music-publisher up --wait
npm run catalogue -- start .catalogue/publisher.sqlite
```

Use the same API and Player links. Press Ctrl+C and run `docker compose -p music-publisher down` when finished.
