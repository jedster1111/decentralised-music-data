# Catalogue HTTP API

Catalogue answers three read-only requests from its index. [Search for The Tide Tables](https://catalogue.jedthompson.co.uk/artists?q=tide) with any HTTP client or [start a local copy](running-catalogue.md). Clients can query it without Player, a login or a connection to Tap. The index can lag behind a publisher's edits.

## Follow a release

In PowerShell, search for “tide” and check the publisher DID. This identifies the account that published the catalogue. Here it’s the band’s own account. Different accounts can share a display name. For a local index or private tunnel, replace the first line with `$base = 'http://127.0.0.1:8787'`.

```powershell
$base = 'https://catalogue.jedthompson.co.uk'
$matchesFound = Invoke-RestMethod "$base/artists?q=tide"
$matchesFound.artists
```

Once The Tide Tables appear, use their DID to list their releases.

```powershell
$band = $matchesFound.artists | Where-Object did -CEQ 'did:plc:ghxhnq7kuk2yazw23k3tnoau'
$did = [uri]::EscapeDataString($band.did)
$catalogue = Invoke-RestMethod "$base/artist?did=$did"
$catalogue.releases | Format-List
```

Open *North Pier (Single)* by its returned address. Compare `tracks[0].uri` with the recording address in the [example release](../examples/catalogue/release/3n5c54naqvl2l.json). The publisher can change the recording title and links at that address.

```powershell
$single = $catalogue.releases | Where-Object title -eq 'North Pier (Single)'
$uri = [uri]::EscapeDataString($single.uri)
Invoke-RestMethod "$base/release?uri=$uri" | ConvertTo-Json -Depth 10
```

If several editions share a title, choose one by its full `uri`. On a fresh index, retry the relevant request if the profile, release or recording has yet to arrive.

## Requests

Send a GET with exactly one query parameter and no body. Encode the value once, including any percent signs in an identifier. Responses are UTF-8 JSON with `Cache-Control: no-store`. Only an exact match for `CATALOGUE_PLAYER_ORIGIN` receives an `Access-Control-Allow-Origin` header. The public service allows `https://music.jedthompson.co.uk`. The local default is `http://127.0.0.1:5174`. Ordinary HTTP clients can omit `Origin`. CORS does not restrict who can send requests.

| GET | Successful response |
| --- | --- |
| `/artists?q=tide` | `{"artists":[{"name":"The Tide Tables","did":"did:plc:ghxhnq7kuk2yazw23k3tnoau"}]}`. A case-insensitive substring of a profile name matches. Surrounding query whitespace is ignored. No matches gives `{"artists":[]}`. |
| `/artist?did=…` | `artist` contains the matching profile's `name` and `did`. Each item in `releases` gives the edition's AT `uri` and `title`, including releases credited to other artists. |
| `/release?uri=…` | Supply a complete `at://<DID>/uk.co.jedthompson.music.catalogue.release/<TID>`. The result gives its `uri`, `title`, `publisher` (DID and name), `artistCredits` and ordered `tracks`. |

Search and release lists have no pagination. Search covers listed profiles only. Discovery requires a valid `self` profile and an active account event. Configured mode also accepts profiles with unknown account activity. Both hide inactive accounts. A credit alone creates no profile.

Every track keeps its one-based `position` and the recording's full AT `uri`, including repeats. A missing recording gives `"recording":null`. Otherwise `recording` contains `title`, `artistCredits` and `sources`. Each source has a `url`. An empty `sources` array means the publisher lists no source. Check which providers and URL schemes your client supports before opening a link.

`artistCredits` is an ordered array of [credits](lexicons.md#artist-credits), each with a `name` and optional `joinPhrase` and `catalogueIds`. A release and each recording independently use their explicit credits or the profile name from their own repository. A missing profile leaves the publisher's `name` and any credit that depends on it `null`.

**Visibility in discovery.** Each publisher needs an active account event. An unknown or inactive release owner gives 404, even by direct link. An active publisher can list a track from another account. If that account is unknown or inactive, the position and address remain but `recording` is `null`, including when it had explicit credits or links. Active accounts need no profile for these reads. Deactivation hides data until reactivation. An account deletion removes the publisher's indexed records. New records must arrive before they can appear again.

Local configured mode allows unknown activity. Older read-only snapshots retain their original visibility rules. Use the current live `discover` command for public serving. Results reflect the last events received, so interruptions can delay withdrawals.

## Limits per request

**Public demo.** All callers share 12 requests across the three routes. One request becomes available again every five seconds, up to 12. At most four can run concurrently. If the proxy replies with 429, wait at least five seconds before retrying. A complete lookup from a name uses three requests. A known release URI takes one.

| What counts | Maximum |
| --- | ---: |
| Encoded request target including path and query | 8,192 bytes |
| Profile keys for a search, before filtering name or activity | 512 |
| Release keys for one artist | 512 |
| Track positions, including repeats and missing recordings | 512 |
| Stored JSON values read across all lookups | 4,194,304 bytes |
| Complete UTF-8 JSON response, including repeated data | 1,048,576 bytes |

Catalogue checks one extra key to detect overflow. **Above 512 profile keys, all name searches fail**, including a search that would have no matches. A direct artist or release lookup can still work. Current indexes omit deleted and invalid entries from the candidate lists. On older snapshots without those indexes, search counts every record key, and artist lookup counts every edition key for that publisher, including deleted keys.

Each distinct recording address and publisher profile costs at most one lookup per release request. The index checks stored value sizes before loading them. Catalogue counts the bytes of each expanded position before adding it. A successful answer is complete. There is no continuation token.

## Failures

Catalogue errors have a JSON `error` string, for example `{"error":"Invalid release URI"}`. The public proxy can return plain text, including 404 for a wrong host, path or method and 429 for a shared limit. Check the HTTP status before decoding JSON.

| Status | Meaning |
| --- | --- |
| 400 | Missing, extra, repeated, blank or invalid query parameter, or an unexpected request body |
| 404 | Unknown route, unlisted artist or absent or hidden release |
| 405 | Unsupported method. Only GET is allowed. |
| 414 | Encoded request target too long. Very large requests can also hit Node's HTTP parser limit and return 431 before Catalogue runs. |
| 422 | `Catalogue query exceeds limits`. The index work or complete answer exceeds a limit above. |
| 503 | Catalogue could not read its index. |

A stopped service gives a connection failure. Only a successful search with an empty `artists` array means no profile matched in this index.

## Operator checks

Use these GETs privately. Player uses the three catalogue routes above and may display older data during an interruption. A failed read gives an error in Player.

| Path | What it checks |
| --- | --- |
| `/health` | 200 when the process can answer HTTP |
| `/ready` | 200 when SQLite can perform record and profile point reads, 503 on failure |
| `/feed` | 200 for `connected` or intentional `snapshot`. Returns 503 for `connecting`, `retrying` or `blocked`, with the same JSON fields in every state. |

`/feed` reports `state`, `acknowledged` (acknowledgements sent since startup, including duplicates), `lastAckAt` (UTC or `null`) and `reason` (`null`, `input`, `write` or `channel`). A connected Tap socket can be quiet. Check Tap’s relay progress separately. The socket alone cannot establish freshness.

The consumer handles one event at a time. It accepts WebSocket messages up to 8 MiB before decoding. The transport pauses above 1 MiB of queued text and stops above 17 MiB, counting two bytes per UTF-16 code unit. Strict decoding permits a record nesting depth of 256 plus two envelope levels, 131,072 entries per container and 8,192 UTF-8 bytes per object key. These are runtime safeguards. They leave the shared Lexicons unchanged.

An invalid music record in a decoded event for a recognised key removes the previous value before acknowledgement. A transport overflow, undecodable message or failed write blocks the feed and leaves the affected delivery unacknowledged. Reads continue from committed data. Inspect the cause privately, fix the input, channel or storage issue, then [restart with the same pair](running-catalogue.md#restart-or-rebuild). Unchanged bad input can block the feed again.

## Run a local copy

The same requests work whether you [discover publishers](running-catalogue.md#discover-publishers), [track one publisher](running-catalogue.md#track-one-publisher) or [serve a snapshot](running-catalogue.md#serve-a-snapshot).
