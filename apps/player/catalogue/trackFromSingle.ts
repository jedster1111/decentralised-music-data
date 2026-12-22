import type { Single } from '../../../shared/catalogue'
import { collections } from '../library/library'

export function trackFromSingle({ single, uri, song, recordingCredits }: Single) {
  if (!recordingCredits) throw new Error('The artist profile is unavailable.')
  // Copy display details only. The publisher controls the sources.
  const value = collections.track.$build({
    title: song.title,
    artistCredits: recordingCredits.map(({ name, joinPhrase, catalogueIds }) => ({
      name,
      ...(joinPhrase !== undefined && { joinPhrase }),
      ...(catalogueIds && { catalogueIds }),
    })),
    catalogueIds: [uri],
    release: { title: single.title },
  })
  return { id: uri, value }
}
