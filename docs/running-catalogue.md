# Run Catalogue locally

Tap streams public music records to Catalogue, which indexes them in SQLite. You can search the index without signing in or running either frontend.

Use Node.js 26 LTS and npm 12. Run all commands from the repository root, starting with `npm ci` once per checkout. To build an index, start Docker Desktop with Linux containers and connect to the internet. If you already have a copy, [serve it without Docker](#serve-a-snapshot).

## Discover publishers

Start with an unused Compose project name and SQLite filename. The project owns Tap's volume. Keep the volume and file together for future runs. Run one Tap instance (port 2480) and one Catalogue server (port 8787) at a time.

**Tap downloads the relay stream continuously.** One local sample measured about 3.9 MB/s. [Stop the feed](#stop-the-live-feed) as soon as you have the records you want.

```sh
docker compose -p music-demo -f compose.yaml -f compose.discovery.yaml up --wait
npm run catalogue -- discover .catalogue/demo.sqlite
```

The [discovery settings](../compose.discovery.yaml) ask Tap to find repositories by music profile. Catalogue creates the database and starts the HTTP API while records arrive. Keep this terminal open.

Open [artist search](http://127.0.0.1:8787/artists?q=tide) and look for **The Tide Tables**. In another terminal, [follow the release in PowerShell](catalogue-api.md#follow-a-release) to check that *North Pier (Single)* and its recording have both arrived. Retry after a few seconds if anything is missing. An empty result only describes this index.

## Stop the live feed

Press Ctrl+C to stop Catalogue. Tap keeps receiving traffic until you stop it too. This command preserves the volume and the SQLite file.

```sh
docker compose -p music-demo -f compose.yaml -f compose.discovery.yaml down
```

## Serve a snapshot

With Tap off, serve the existing file read-only. The same [HTTP API](catalogue-api.md) works without fetching new records. Stop with Ctrl+C.

```sh
npm run catalogue -- serve .catalogue/demo.sqlite
```

To inspect the file directly, use `list` for addresses and CIDs or `get` for a complete record.

```sh
npm run catalogue -- list .catalogue/demo.sqlite
npm run catalogue -- get .catalogue/demo.sqlite at://did:plc:ghxhnq7kuk2yazw23k3tnoau/uk.co.jedthompson.music.catalogue.recording/3n5c54naqvk2l
```

## Browse in Player

With Catalogue running, start the apps with `npm run dev` in another terminal if they’re not already open.

1. Open [Player with Catalogue](http://127.0.0.1:5174/?catalogue). If signed out, choose **Open public library**.
2. Expand **Artist catalogue**, enter **tide** and choose **Search Catalogue**. Select **The Tide Tables** and open *North Pier (Single)*. Compare the recording address with the HTTP result.
3. Open *Windowlicker (005 test release)*. The Tide Tables published it. Aphex Twin gets both the release and recording credits.

To see a new single arrive, keep Tap running and use Catalogue’s `discover` or `start` command. If you’re serving a snapshot, [restart the live feed](#restart-or-rebuild) first. Then [publish a single and save it](../README.md#publish-a-single-and-save-it). Reopen the Player link after sign-in and choose **Refresh releases** if needed.

In development, `?catalogue` selects `http://127.0.0.1:8787`. Setting `VITE_CATALOGUE_URL` to a service origin before starting Player overrides this and enables Catalogue even without the flag. By default [Player](http://127.0.0.1:5174/) reads singles directly, as do production builds.

## Restart or rebuild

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
