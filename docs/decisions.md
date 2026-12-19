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
