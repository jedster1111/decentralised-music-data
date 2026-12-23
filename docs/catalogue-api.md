# Catalogue HTTP API

Catalogue answers three public, read-only requests from its local index. You'll need the service address and an artist name. You can use any HTTP client without Player, a login or a connection to Tap. The index can lag behind a publisher's edits.

## Follow a release

Try these commands in PowerShell with Catalogue running. Check the DID if several artists have the same name. This example follows the first result for “tide” and opens *North Pier (Single)*.

```powershell
$base = 'http://127.0.0.1:8787'
$matchesFound = Invoke-RestMethod "$base/artists?q=tide"
$matchesFound.artists
$did = [uri]::EscapeDataString($matchesFound.artists[0].did)
$catalogue = Invoke-RestMethod "$base/artist?did=$did"
$catalogue.releases | Format-List
$single = $catalogue.releases | Where-Object title -eq 'North Pier (Single)'
$uri = [uri]::EscapeDataString($single.uri)
Invoke-RestMethod "$base/release?uri=$uri" | ConvertTo-Json -Depth 10
```

To open another edition, use its complete `uri` from the list. Encode each query value once, including any percent signs within an identifier.

## Requests

Each GET returns JSON. Browser requests from Player at `http://127.0.0.1:5174` can read the responses.

| GET | Successful response |
| --- | --- |
| `/artists?q=tide` | `{"artists":[{"name":"The Tide Tables","did":"did:plc:ghxhnq7kuk2yazw23k3tnoau"}]}`. A case-insensitive substring of a profile name matches. Surrounding query whitespace is ignored. No matches gives `{"artists":[]}`. |
| `/artist?did=…` | `artist` contains the matching profile's `name` and `did`. Each item in `releases` gives the edition's AT `uri` and `title`, including releases credited to other artists. |
| `/release?uri=…` | Supply a complete `at://<DID>/uk.co.jedthompson.music.catalogue.release/<TID>`. The result gives its `uri`, `title`, `publisher` (DID and name), `artistCredits` and ordered `tracks`. |

Every track keeps its one-based `position` and the recording's full AT `uri`. A repeated recording occupies a separate position each time. A missing recording gives `"recording":null`. Otherwise `recording` contains `title`, `artistCredits` and `sources`. Each source has a `url`. An empty array means the publisher lists no source. Decide which providers and URL schemes your client supports before opening a link.

[Credits](lexicons.md#where-the-credit-comes-from) are ordered arrays. A release and each recording independently use their explicit credits or the profile name from their own repository. A missing or [unlisted profile](lexicons.md#current-app-support) leaves the publisher's `name` and any credit that depends on it `null`. A release can still be opened directly by address.

## Failures

Expect a JSON `error` string on failure. Use the status code to distinguish a bad request (400 for a missing, repeated, blank or malformed required argument), an unknown route or absent profile or release (404), an unsupported method (405) and an unreadable index (503). A stopped service gives a connection failure. Only a successful search can establish that no profile matched in this index.

## Run a local copy

With Node.js 26 and `npm ci` at the repository root, serve an existing index read-only. This example uses the [007E discovery index](work-packages/007e-player-catalogue.md#try-it-locally) retained on Jed's machine. Tap can stay off.

```sh
npm run catalogue -- serve .catalogue/discovery-review.sqlite
```

To inspect the release used in Player's save demo, change the title filter in the walkthrough to `'Loud Bark (007 test single)'`. The earlier 007B copy at `.catalogue/rebuild.sqlite` predates this single.

For a fresh copy, [track the configured publisher](work-packages/007b-catalogue-index.md#rebuild) with `start` or [find publishers by profile](work-packages/007d-discover-publishers.md#try-it-locally) with `discover`. Both commands consume Tap events and serve the same HTTP API in one process. Use a new volume and index for each trial. Run only one server at a time. Stop it with Ctrl+C.
