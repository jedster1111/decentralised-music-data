# Decentralised Music Data

You should be able to cancel your last streaming subscription and still have a music library.

## One library, many apps

Spotify brings music discovery, library management and playback together in one service. What if you could choose a different app for each?

Imagine discovering *North Pier* in an app dedicated to your local music scene. You save it there, organise it in another app and open your favourite player to listen. The track is already in your library.

In our prototype, artists publish releases, recordings and streaming links in their own AT Protocol accounts. You keep your saves in yours. Both sets of records are public, so any app that understands the [record formats](docs/lexicons.md) can read them. A save can point to the artist’s recording and stay valid even when the streaming link changes.

The same public records could support competing apps at each layer.

```mermaid
flowchart TB
    accTitle: One library, many apps
    accDescr: Discovery apps can index artists’ releases. Library organisers can read your saves. Music players can use both your saved tracks and the artist’s current streaming links.
    Artist[("Artist’s catalogue")] -->|Releases| Discovery[Discovery apps]
    Artist -->|Streaming links| Players[Music players]
    Listener[("Your library")] -->|Saved tracks| Players
    Listener -->|All saves| Organisers[Library organisers]
```

A new discovery service could start with the catalogues artists have already published. A new player could open the library you’ve spent years building.

## Try it without signing in

[Player](https://music.jedthompson.co.uk/) lets you explore a listener’s public library and listen to saved tracks. [Artist](https://artist.jedthompson.co.uk/) shows the catalogue published by The Tide Tables. [Catalogue](https://catalogue.jedthompson.co.uk/artists?q=tide) makes artists and releases searchable by other apps.

[How the apps work](docs/architecture.md) · [Hosting and deployment](docs/hosting.md) · [All documentation](docs/README.md)

## Run Player and Artist

Use Node.js 26 LTS and npm 12 from the repository root. Install once, then start both apps.

```sh
npm ci
npm run dev
```

Use the exact addresses below for local sign-in. To run just one app, use its command in place of `npm run dev`.

| App | Run separately | Test account |
| --- | --- | --- |
| [Player](http://127.0.0.1:5174/) | `npm run dev:player` | `music-data-test.bsky.social` |
| [Artist](http://127.0.0.1:5180/) | `npm run dev:artist` | `thetidetables.bsky.social` |

**Local and hosted apps use the same public records.** Only the two test accounts can make changes through the apps. Saves, dates, catalogue edits and removals are public immediately. Anyone can keep copies.

Local Player reads singles directly from The Tide Tables’ account. For the same artist search as hosted Player, [run Catalogue locally](docs/running-catalogue.md).
