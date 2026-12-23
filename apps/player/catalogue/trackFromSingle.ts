import type { Single } from '../../../shared/catalogue'
import type { ArtistCredit } from '../../../shared/credits'
import { collections } from '../library/library'

export function trackFromSingle({ single, uri, song, recordingCredits }: Single) {
  if (!recordingCredits) throw new Error('The artist profile is unavailable.')
  return catalogueTrack(uri, song.title, single.title, recordingCredits)
}

export function catalogueTrack(
  uri: string,
  title: string,
  release: string,
  credits: ArtistCredit[],
) {
  // Copy display details only. The publisher controls the sources.
  const value = collections.track.$build({
    title,
    artistCredits: credits.map(({ name, joinPhrase, catalogueIds }) => ({
      name,
      ...(joinPhrase !== undefined && { joinPhrase }),
      ...(catalogueIds && { catalogueIds }),
    })),
    catalogueIds: [uri],
    release: { title: release },
  })
  return { id: uri, value }
}
