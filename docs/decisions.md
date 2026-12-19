# Prototype decisions

These notes capture what we agreed and why. Decisions can change. When we revisit one, leave a short note explaining what changed our minds. Open questions and candidate technologies belong in the [prototype plan](implementation-plan.md).

## Initial scope

**Focus on one listener managing their library.** Each save belongs to one listener. Two listeners can save the same artist independently and share a catalogue identifier. Keeping that distinction visible in the public records lets others build analysis tools without requiring us to run a network-wide index.

**Test the library on its own.** Start with the existing artist, release group and recording examples. Keeping playback, listening history and social features outside this experiment makes it easier to tell whether the saves alone describe the listener's library.

**Aim for a real AT Protocol repository.** Local examples are useful for development. We need an actual PDS to learn whether the intended access and record operations work in practice. Account, hosting and authentication details remain open.

**Include an independent reader.** A second client should be able to reconstruct the library from public records and the shared definitions alone. This gives us a way to detect dependencies on the original application's storage or behaviour.

## Local browser

**Start with a read-only view of the examples.** This lets us check what a listener can see from the saves alone before choosing account and hosting arrangements. The React and TypeScript browser uses Vite and generates types and validators from the existing Lexicons so the app and examples share one set of record definitions.

## Public repository experiment

**Read directly from the listener’s PDS.** This tests whether a browser can reconstruct one library without a project backend. Bluesky’s public resolver handles the initial handle lookup. A DID can be used independently of that resolver.

**Use Jed’s domain and a dedicated Bluesky test account.** Use `uk.co.jedthompson.music.library` for test records because Jed controls the domain. A separate account keeps public experiments away from personal saves. The namespace is for testing and changing it later would change the records’ AT URIs.

## After milestone 2

**Prioritise library management before a second reader.** The browser recovered the published saves without the publishing tool running or access to its local keys. The two tools share code, so interoperability with a separate implementation remains open. We expect trying real saves, duplicate handling, corrections and removal to teach us more about the draft now.

**Limit browser sign-in to the test account for 3A.** Check the returned DID to keep personal accounts out of the experiment. Public reads already work anonymously, so we only request `atproto`.

**Keep MusicBrainz traffic low during 3B.** Search only on explicit submission of a title and optional artist. A restricted Vite endpoint identifies the project to [MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting) and shares cached results and in-flight requests across tabs. It allows one upstream request at a time and waits two seconds after success. It never queues or automatically retries searches. Previews use the returned data locally.

**Back off after consecutive failures.** A fixed minute made transient failures frustrating. Wait 5, 10, 20, 40 and then 60 seconds, honouring longer Retry-After values. Only a successful upstream response resets the sequence. The button counts down until a manual retry is possible.

**Try official releases for 3B search.** The intended Radiohead recording appeared 22nd among equally scored matches. Request up to 25 recordings with at least one official release in one search to reduce bootleg-only matches while retaining MusicBrainz ordering. This filter applies only to discovery. The library can still represent any recording.

**Compare local ranking with MusicBrainz order.** Official filtering still put a music video first and the 2007 album recording tenth for Radiohead’s *Nude*. Let listeners switch between a suggested order and the original response without hiding candidates or making another request. Ranking applies only to the returned page and adds nothing to the shared record.

**Rank up to 100 recordings and show ten at a time.** The 25-result limit excluded the Pixies album recording entirely. A larger response costs more bandwidth but avoids extra requests for each page. Ignore punctuation when comparing titles because the missing question mark in *Where Is My Mind?* gave an unrelated live version priority. Keep the catalogue spelling in previews.
