# Decentralised Music Data

*An open approach to user-owned personal music data, built on AT Protocol.*

You should be able to cancel your last streaming subscription and still have a music library.

The aim is to give people a lasting record of the music they care about and what they've heard. They should be able to change players, streaming services and even the application they use to manage their collection without starting again.

## What that would feel like

Imagine you save an album in a music discovery app. Months later, you open a player built by someone else. The album is already in your library. The player can look for it on a service you use or among your local files. If it can't find a playable copy, you still have the album saved.

As you listen, the player can record what you heard. A separate statistics app can use that history to show which artists you've returned to over the years, across every player you've used. If the discovery app shuts down, neither the player nor the statistics app needs it to keep working.

## What belongs to the listener

Saving music and listening to it are two independent actions. You can save a track you've never heard, hear something you never save, or remove an album from your collection without erasing years of listening history.

Those distinctions matter when different apps interpret the same data. A recommendation engine might take repeated listens as a sign of interest. Only the listener can say whether a track is a favourite.

## Where the boundaries are

| Question | Responsibility |
| --- | --- |
| Which artist, release or track is this? | A music catalogue. MusicBrainz is our starting point for shared identifiers. |
| What have I saved or listened to? | Personal records in the listener's AT Protocol repository. |
| Where can I play it? | Each player resolves the music against the sources available to it. |
| What can I learn from my history? | Independent applications interpret the records and build their own views. |

The library should need very little copied catalogue data. A catalogue correction shouldn't change what someone saved, and a missing match shouldn't erase a listen. Playback URLs, provider accounts and availability belong with the player.

## Why AT Protocol

The inspiration is Dan Abramov's [A Social Filesystem](https://overreacted.io/a-social-filesystem/). Think of a save or a listen as a small file in a folder the listener controls. A player can add a listen without rewriting the collection. Another app can read it without asking the player for an export.

We want to work directly with AT Protocol records and lexicons. The practical test is whether an independent developer can build a useful app from the shared record definitions and a listener's repository alone. The original app's database and API should be unnecessary.

This is an exploratory project. We're assuming **public records** for the initial experiment. Anyone could read and retain them, including the timestamps of individual listens. Publishing listening history is a separate choice from saving music.

The [first library draft](docs/library.md) explores separate collections for artists, releases and tracks. Each save keeps its address as catalogue matches change. Earlier [design explorations](archive/README.md) are preserved for context.

See the [prototype plan](docs/implementation-plan.md) for the experiment we're working on and the questions still open.

## Run the local library browser

With Node.js 24.11 or later in the 24.x series and npm, run the following from the repository root.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Search for Queen or Radiohead, or expand a save to see its collection, record key and JSON. Choose **Local examples** to return to the [four example saves](examples/library/) at any time.

To inspect the public test account, enter `music-data-test.bsky.social` or `did:plc:jjo5byrotxycqwottwh2tlfd` and choose **Load library**. The browser sends handles to Bluesky’s public resolver, checks the DID document and queries the account’s PDS directly. Entering a DID skips the handle lookup. The reader only checks the three draft `uk.co.jedthompson.music.library` collections, so most accounts will show an empty library. Public lookup needs no sign-in and makes no writes.

The public test account contains one artist, one release and three tracks. It includes Radiohead’s *Nude* alongside the four local examples. Both use [catalogue IDs](docs/library.md#catalogue-ids) such as `musicbrainz.org:a74b1b7f-71a5-4011-9441-d0b5e4122711`.

## Choose a MusicBrainz search mode

Stop the current server before switching modes. Open **Find a track, release or artist** to see the active source.

| Command | Search behaviour |
| --- | --- |
| `npm run dev` | Search the bundled samples and locally recorded results. Even an empty result makes no MusicBrainz request. |
| `npm run dev:live` | Search MusicBrainz by artist name or by title and optional artist. |
| `npm run dev:record` | Run the same live search and keep successful responses in the Git-ignored `.musicbrainz/` folder. |

Try `Nud` as a track title, `Radiohead` with the title blank, or `Under Pressure` by `Bowie` as either a track or release. Local search ignores case, spacing and punctuation in words. With the artist field blank, the title field also matches artists. The [starter catalogue](scripts/starterCatalogue.js) mixes saved search results with hand-built examples using real IDs. Some metadata is incomplete. Local order and scores cannot reproduce a new live query.

To expand the catalogue, use record mode to search for a track, release or artist, then restart with `npm run dev`. Each query replaces its previous response. Local search combines pages by MusicBrainz ID within each type. Record tracks, releases and artists separately. Removing the folder resets the catalogue to the bundled samples on restart.

**Only catalogue search runs locally.** Account lookups, sign-in, membership checks and public writes still use the network. Check the preview before publishing sample data.

## Find and save an artist

Run `npm run dev`, open **Find a track, release or artist** and set **Find** to **Artist**. Search for **Queen** or **Radiohead**. Suggested order favours exact names. Type, area and disambiguation help tell matches apart when available. **Preview save** shows the artist name and MusicBrainz ID without publishing anything.

Only a separate artist save counts towards **✓ In library**. The original test library credits Queen on *Bohemian Rhapsody* and saves Radiohead explicitly. Sign out and back in if your session lacks artist permissions.

**Add to library immediately publishes the artist and save date.** In **View my library**, expand the artist, choose **Remove from library** and then **Confirm removal** to delete that save. Tracks, releases and their credits stay intact.

## Find and save a release

Run `npm run dev`, open **Find a track, release or artist** and set **Find** to **Release**. Try `In Rainbows` by `Radiohead`. Search looks for [MusicBrainz release groups](https://musicbrainz.org/doc/MusicBrainz_API/Search#Release_Group) with an official edition. Suggested order favours exact titles and artist credits. **Preview save** shows the group ID, title and credits. The year, release type and disambiguation help distinguish results and stay out of the record.

Sign in again if your session only has track permissions. A matching release save shows **✓ In library** even when you’re browsing someone else’s library. *In Rainbows* is already in the original test library. You can check its address in the preview without changing it. A track associated with the album doesn’t count as a release save.

For an unsaved release, **Add to library publishes the release and date immediately**. The app checks for duplicates and verifies the public record. If the result is uncertain, use **Retry public save** before switching search type or starting another search. Both actions clear retry details.

In **View my library**, expand a release and choose **Remove from library**. **Confirm removal** deletes only that public release save. Anyone may retain earlier copies. Adding or removing a release leaves tracks, their release associations and artists untouched.

## Preview a track

Run `npm run dev` and open **Find a track, release or artist**. Enter `Weird Fishes/Arpeggi` and `Radiohead`, then choose **Search MusicBrainz**. Look for *In Rainbows* (2007, 5:18) and choose **Preview save**. You can compare other matches without another search. No sign-in is needed and nothing is saved.

Search requests up to 100 tracks that appear on an official release. The browser ranks the whole response and shows ten matches at a time. **Show more** reveals the next ten locally. Title comparisons ignore punctuation while preserving the original title in the preview. **Suggested** favours exact title and artist matches, then tracks without live, remix, DJ mix or video markers. It compares the number of distinct official album and single releases in the response, excluding compilations, live releases, remixes and DJ mixes. MusicBrainz score breaks remaining ties. Switch **Order** to **MusicBrainz** to compare the original results without making another request. Use **Release** to choose one appearance, including unofficial releases, or **No release** to omit the association. The picker starts on a suggested release. Changing the selection updates the preview locally and keeps the recording ID unchanged.

Only the Vite development server provides search. In live and record modes it makes one MusicBrainz request on a cache miss. It keeps up to 32 result sets in memory for 30 minutes, including empty searches. Tabs using that server share the cache and cooldown. Restarting clears both. Run one server at a time because separate processes cannot coordinate requests.

Tracks and releases store [ordered artist credits](docs/library.md#artist-credits). Search uses artist IDs supplied in the MusicBrainz response without extra artist requests. To compare the two Radiohead versions without a live search, open the [local review page](http://127.0.0.1:5173/track-review.html) and choose **Compare offline labels**. Try changing *Nude* from the album to the single. The comparison uses only the proposed saved fields, including duration, version and the selected release. The live performance uses an illustrative version label. Signed-in membership checks still use the public repository.

## Add a track to your library

[Sign in with the test account](#try-browser-sign-in) on port 5173 and search for a track. Each search with readable results checks the signed-in account’s tracks, even while you browse another library. If your library is open, the check also refreshes its track list. Loading your library updates membership in open search results. An exact MusicBrainz recording ID shows **✓ In library**. Choose **Preview save** to see existing addresses and dates. The migrated *Bohemian Rhapsody* track has recording ID `b1a9c0e9-d987-4042-ae91-78d6a3267d69`.

Choose a release or **No release**, then click **Add to library** once. **This publishes the track and save date publicly without another confirmation.** Anyone can retain them. **Preview save** is optional and makes no writes. The separate sample review page only offers previews.

The app rechecks the test account for the recording, skips existing saves and stops on incomplete reads. It sends the record to the account’s PDS and verifies the exact address and contents through a public read. No further MusicBrainz request is needed. If you’re viewing the signed-in account, its track list updates automatically. Otherwise choose **View my library** to see the result.

If confirmation fails, **Retry public save** checks the address first and reuses the key and date if another request is needed. A different record at that address stops the retry. Starting a new search, signing out or reloading clears pending retry details. Check the public library before trying again. Another client can still save the recording between the last check and creation.

## Change a saved track’s release

Sign in with track update permission. In **Find a track, release or artist**, search for `Nude` by `Radiohead`. On the result marked **✓ In library**, compare the saved release with the **Release** picker. Choose the *Nude* single, or **No release** to clear just the association. **Preview save** is optional and shows the address and CID. Previewing and selecting publish nothing.

**The change button publishes immediately.** If several saves match, use the button beneath the address you want to edit. Only that track’s release changes. The app keeps its key, recording IDs, save date and other fields. It leaves separate release saves alone. It blocks replacement if the old release has unfamiliar fields or references to another catalogue.

The app rechecks the public record and sends its observed CID with the update. If another client changed the save, review the refreshed result. If verification is uncertain, check **View my library** before trying again.

## Remove a saved track

Sign in with track deletion permission and choose **View my library**. Expand a track and choose **Remove from library**. Review the save in place, then choose **Cancel** or **Confirm removal**. You can try the first step with *North Pier* without a MusicBrainz match. Cancel to keep the original test saves intact.

**Confirm removal deletes that public save.** Anyone may retain earlier copies. Other saves of the same recording, artists and releases stay in place. Saving again creates a new key and date.

The app checks the selected address and CID before deleting and reads the tracks back afterwards. If the save changed, review the refreshed library. If removal is unconfirmed, reload **View my library** before trying again.

## Check a change

Run `npm run check` for the same checks as GitHub Actions on pushes and pull requests. It generates the Lexicon types and validators once, checks formatting, runs ESLint and TypeScript, runs the offline tests and builds the browser. No account or credentials are needed.

For shorter checks, use `npm test` for the tests or `npm run build` for type checking and a production build. Both regenerate the Lexicon code. Restart the dev server after editing a Lexicon.

Use `npm run format` to apply Prettier to the app, scripts, ESLint configuration and HTML. Generated files are ignored. Run `npm run lint` to check the code and React Hooks separately.

## Keep changes readable

- Keep tests and fixtures beside the feature they exercise. Use [library](src/library/) for saved records, browsing and library changes, [reader](src/reader/) for identity and repository reads, [session](src/session/) for sign-in and [search](src/search/) for MusicBrainz search and previews. Keep app wiring in [App.tsx](src/App.tsx).
- Give each function one job. Name steps after the decisions they make. For example, [resolveIdentity](src/reader/identity.ts) resolves the account, checks the document, verifies the handle and returns the PDS origin.
- Prefer `const` and leave inputs unchanged. Keep mutable state local and make its lifetime clear. A local index can be built in a loop. A cooldown can change between requests. ESLint catches variables that never need reassignment, but `const` still allows object mutation.
- Run `npm run complexity` to see functions scoring above 10. ESLint starts at one and counts branches, including short-circuit operations and optional chains. Use the report to look for mixed responsibilities. Extract a step when its name makes the caller easier to read. The starting limit for `npm run check` is 12 per function, including tests and scripts.

## Migrate the original public saves

Run `npm run migrate` to check the test account and preview the batch without signing in. It compares all five collections with the [four original saves](scripts/original-saves.json) and the validated current examples. Keep `.music-seed-keys.json` in place.

Only the test account operator should run `npm run migrate -- --publish`. Review the batch before entering a temporary app password at the hidden prompt. Blank Enter cancels. The batch updates Radiohead in place, creates one release and two tracks with their original keys and deletes the three old records. Their AT URIs change. Anyone may retain the public data. Revoke the app password afterwards.

The batch requires the repository commit observed before inspection. If the repository changes or the outcome is unclear, rerun the preview. A completed migration reports four verified saves. Repeating the publish command then repairs the local key mapping without signing in or writing again. Unexpected or partial records stop the migration.

## Seed the dedicated test account

**The public migration is complete.** The local seed keys now point to the four migrated saves. Use the seed script only for the original setup or to verify an exact match.

Run `npm run seed` for an offline preview of the four example records and the target account. The proposed keys can change until the first publish attempt.

Only the operator of `music-data-test.bsky.social` should run `npm run seed -- --publish`. This creates **public records** that others can retain after deletion. Review the printed records and target before entering a temporary app password at the hidden terminal prompt. Press Enter with no password to cancel. Revoke the app password after testing.

The script checks the expected DID and PDS, creates the four saves in one batch and reads them back to print their AT URIs and CIDs. Keep the ignored `.music-seed-keys.json` file for retries. It contains record keys only. If a request times out, repeat the same command with that file intact. Matching saves are reported without writing again. Unexpected saves stop the script.

## Try browser sign-in

Open [the local browser](http://127.0.0.1:5173/) and choose **Sign in with test account**. Use only `music-data-test.bsky.social` and enter credentials on Bluesky’s site. Use the same browser and loopback address for reloads because the SDK stores the session in that browser origin.

The app requests `atproto` and separate `create`, `update` and `delete` permissions for `uk.co.jedthompson.music.library.track`. It also requests `create` and `delete` for `uk.co.jedthompson.music.library.release` and `uk.co.jedthompson.music.library.artist`. Each permission covers its whole collection. Signing in displays the granted scopes and publishes nothing. A create-only session can still add tracks. Sign out and sign in again to request editing and removal.

Check the signed-in DID against the one above. **View my library** loads that DID through the public reader. **Sign out** leaves the viewed library on screen.
