# Open questions about a listener’s library

The [Lexicon reference](../lexicons.md#record-types) now covers the record definitions, [matching rules](../lexicons.md#catalogue-ids) and [how clients work with saves](../lexicons.md#working-with-saves). These ideas remain open.

- **Duplicate saves.** Two imports can give the same recording different addresses and dates. How should a listener choose which to keep? Preserve both until the listener chooses to merge them. What happens to [playback preferences](../architecture.md#what-happens-when-you-save-a-track) tied to either address?
- **Listening history.** If a listener removes a save, their listening history should survive. How could a client keep that history independently of the save?

Specific editions, favourites, follows and listening events remain outside the listener’s save formats.
