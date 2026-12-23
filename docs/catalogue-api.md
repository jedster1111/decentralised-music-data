# Catalogue HTTP API

Catalogue answers three read-only requests from its local index. Use any HTTP client with a running service or [start a local copy](running-catalogue.md). Clients can query it without Player, a login or a connection to Tap. The index can lag behind a publisher's edits.

## Follow a release

In PowerShell, search for “tide” and check the publisher DID. This identifies the account that published the catalogue. Here it’s the band’s own account. Different accounts can share a display name.

```powershell
$base = 'http://127.0.0.1:8787'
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

Send a GET with exactly one query parameter. Encode its value once, including any percent signs in an identifier. The local base URL is `http://127.0.0.1:8787`. Responses are UTF-8 JSON with `Cache-Control: no-store`. Cross-origin browser access is limited to `http://127.0.0.1:5174`.

| GET | Successful response |
| --- | --- |
| `/artists?q=tide` | `{"artists":[{"name":"The Tide Tables","did":"did:plc:ghxhnq7kuk2yazw23k3tnoau"}]}`. A case-insensitive substring of a profile name matches. Surrounding query whitespace is ignored. No matches gives `{"artists":[]}`. |
| `/artist?did=…` | `artist` contains the matching profile's `name` and `did`. Each item in `releases` gives the edition's AT `uri` and `title`, including releases credited to other artists. |
| `/release?uri=…` | Supply a complete `at://<DID>/uk.co.jedthompson.music.catalogue.release/<TID>`. The result gives its `uri`, `title`, `publisher` (DID and name), `artistCredits` and ordered `tracks`. |

Search and release lists have no pagination. Search covers listed profiles only. Discovery requires a valid `self` profile and an active account event. Configured mode also accepts profiles with unknown account activity. Both hide inactive accounts. A credit alone creates no profile.

Every track keeps its one-based `position` and the recording's full AT `uri`, including repeats. A missing recording gives `"recording":null`. Otherwise `recording` contains `title`, `artistCredits` and `sources`. Each source has a `url`. An empty `sources` array means the publisher lists no source. Check which providers and URL schemes your client supports before opening a link.

`artistCredits` is an ordered array of [credits](lexicons.md#artist-credits), each with a `name` and optional `joinPhrase` and `catalogueIds`. A release and each recording independently use their explicit credits or the profile name from their own repository. A missing or unlisted profile leaves the publisher's `name` and any credit that depends on it `null`. An indexed release can still be opened directly by address.

## Failures

Errors have a JSON `error` string, for example `{"error":"Invalid release URI"}`.

| Status | Meaning |
| --- | --- |
| 400 | Missing, extra, repeated, blank or invalid query parameter |
| 404 | Unknown route, unlisted artist or absent release |
| 405 | Unsupported method. Only GET is allowed. |
| 503 | Catalogue could not read its index. |

A stopped service gives a connection failure. Only a successful search with an empty `artists` array means no profile matched in this index.

## Run a local copy

The same requests work whether you [discover publishers](running-catalogue.md#discover-publishers), [track one publisher](running-catalogue.md#track-one-publisher) or [serve a snapshot](running-catalogue.md#serve-a-snapshot).
