# Decentralised Music Data

*An open approach to user-owned personal music data, built on AT Protocol.*

You should be able to cancel your last streaming subscription and still have a music library.

The aim is to give people a lasting record of the music they care about and what they've heard. They should be able to change players, streaming services and even the application they use to manage their collection without starting again.

## What that would feel like

Imagine you save an album in a music discovery app. Months later, you open a player built by someone else. The album is already in your library. The player can look for it on a service you use or among your local files. If it can't find a playable copy, you still have the album saved.

As you listen, the player can record what you heard. A separate statistics app can use that history to show which artists you've returned to over the years, across every player you've used. If the discovery app shuts down, neither the player nor the statistics app needs it to keep working.

## What belongs to the listener

Saving music and listening to it are two independent actions. You can save a recording you've never heard, hear something you never save, or remove an album from your collection without erasing years of listening history.

Those distinctions matter when different apps interpret the same data. A recommendation engine might take repeated listens as a sign of interest. Only the listener can say whether a recording is a favourite.

## Where the boundaries are

| Question | Responsibility |
| --- | --- |
| Which artist, album or recording is this? | A music catalogue. MusicBrainz is our starting point for shared identifiers. |
| What have I saved or listened to? | Personal records in the listener's AT Protocol repository. |
| Where can I play it? | Each player resolves the music against the sources available to it. |
| What can I learn from my history? | Independent applications interpret the records and build their own views. |

The library should need very little copied catalogue data. A catalogue correction shouldn't change what someone saved, and a missing match shouldn't erase a listen. Playback URLs, provider accounts and availability belong with the player.

## Why AT Protocol

The inspiration is Dan Abramov's [A Social Filesystem](https://overreacted.io/a-social-filesystem/). Think of a save or a listen as a small file in a folder the listener controls. A player can add a listen without rewriting the collection. Another app can read it without asking the player for an export.

We want to work directly with AT Protocol records and lexicons. The practical test is whether an independent developer can build a useful app from the shared record definitions and a listener's repository alone. The original app's database and API should be unnecessary.

This is an exploratory project. We're assuming **public records** for the initial experiment. Anyone could read and retain them, including the timestamps of individual listens. Publishing listening history is a separate choice from saving music.

The [first library draft](docs/library.md) explores separate collections for artists, release groups and recordings. Each save keeps its address as catalogue matches change. Earlier [design explorations](archive/README.md) are preserved for context.

See the [prototype plan](docs/implementation-plan.md) for the experiment we're working on and the questions still open.

## Run the local library browser

With Node.js 24.11 or later in the 24.x series and npm, run the following from the repository root.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Search for Queen or Radiohead, or expand a save to see its collection, record key and JSON. Choose **Local examples** to return to the [four example saves](examples/library/) at any time.

To see the four public test saves, enter `music-data-test.bsky.social` or `did:plc:jjo5byrotxycqwottwh2tlfd` and choose **Load library**. The browser sends handles to Bluesky’s public resolver, checks the DID document and queries the account’s PDS directly. Entering a DID skips the handle lookup. The reader only checks the three draft `uk.co.jedthompson.music.library` collections, so most accounts will show an empty library. No sign-in is needed and the browser publishes nothing.

## Preview a recording

Run `npm run dev` and open **Find a recording**. Enter `Weird Fishes/Arpeggi` and `Radiohead`, then choose **Search MusicBrainz**. Look for *In Rainbows* (2007, 5:18) and choose **Preview record**. You can compare other matches without another search. No sign-in is needed and nothing is saved.

Search requests up to 100 recordings that appear on an official release. The browser ranks the whole response and shows ten matches at a time. **Show more** reveals the next ten locally. Title comparisons ignore punctuation while preserving the original title in the preview. **Suggested** favours exact title and artist matches, then recordings without live, remix, DJ mix or video markers. It compares the number of distinct official album and single releases in the response, excluding compilations, live releases, remixes and DJ mixes. MusicBrainz score breaks remaining ties. Switch **Order** to **MusicBrainz** to compare the original results without making another request. Expand a result’s other titles to see where else the recording appears, including unofficial releases.

Only the Vite development server provides search. Restart it if it was already running when the configuration was added. Each submission sends the title and optional artist to the local server. It makes one MusicBrainz request on a cache miss. It keeps up to 32 result sets in memory for 30 minutes, including empty searches. Tabs using that server share the cache and cooldown. Restarting clears both. Run one server at a time because separate processes cannot coordinate requests.

## Check a change

Run `npm run check` for the same checks as GitHub Actions on pushes and pull requests. It generates the Lexicon types and validators once, checks formatting, runs ESLint and TypeScript, runs the offline tests and builds the browser. No account or credentials are needed.

For shorter checks, use `npm test` for the tests or `npm run build` for type checking and a production build. Both regenerate the Lexicon code. Restart the dev server after editing a Lexicon.

Use `npm run format` to apply Prettier to the app, scripts, ESLint configuration and HTML. Generated files are ignored. Run `npm run lint` to check the code and React Hooks separately.

## Seed the dedicated test account

Run `npm run seed` for an offline preview of the four example records and the target account. The proposed keys can change until the first publish attempt.

Only the operator of `music-data-test.bsky.social` should run `npm run seed -- --publish`. This creates **public records** that others can retain after deletion. Review the printed records and target before entering a temporary app password at the hidden terminal prompt. Press Enter with no password to cancel. Revoke the app password after testing.

The script checks the expected DID and PDS, creates the four saves in one batch and reads them back to print their AT URIs and CIDs. Keep the ignored `.music-seed-keys.json` file for retries. It contains record keys only. If a request times out, repeat the same command with that file intact. Matching saves are reported without writing again. Unexpected saves stop the script.

## Try browser sign-in

Open [the local browser](http://127.0.0.1:5173/) and choose **Sign in with test account**. Use only `music-data-test.bsky.social` and enter credentials on Bluesky’s site. Use the same browser and loopback address for reloads because the SDK stores the session in that browser origin.

The permission test requests `atproto` and `repo:uk.co.jedthompson.music.library.recording?action=create`. This allows creating records across the recording collection. The browser displays the granted scopes and publishes nothing. If you restored an identity-only session, sign out and sign in again to request the new scope.

Check the signed-in DID against the one above. **View my library** loads that DID through the public reader. **Sign out** leaves the viewed library on screen.
