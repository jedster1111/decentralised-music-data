# Prototype decisions

These notes capture what we agreed and why. Decisions can change. When we revisit one, leave a short note explaining what changed our minds. Open questions and candidate technologies belong in the [prototype plan](implementation-plan.md).

## Initial scope

**Test the library on its own.** Start with the existing artist, release group and recording examples. Keeping playback, listening history and social features outside this experiment makes it easier to tell whether the saves alone describe the listener's library.

**Aim for a real AT Protocol repository.** Local examples are useful for development. We need an actual PDS to learn whether the intended access and record operations work in practice. Account, hosting and authentication details remain open.

**Include an independent reader.** A second client should be able to reconstruct the library from public records and the shared definitions alone. This gives us a way to detect dependencies on the original application's storage or behaviour.
