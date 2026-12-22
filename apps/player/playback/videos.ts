import type { Track } from '../library/library'
import { formatCredits } from '../../../shared/credits'

export function recordingId(value: Track) {
  const prefix = 'musicbrainz.org:'
  return value.catalogueIds?.find((id) => id.startsWith(prefix))?.slice(prefix.length)
}

export function searchUrl(track: Track) {
  const query = [formatCredits(track.artistCredits), track.title].filter(Boolean).join(' ')
  return 'https://www.youtube.com/results?' + new URLSearchParams({ search_query: query })
}

const key = (uri: string) => 'player.video.' + uri

export function preference(uri: string): { id: string | null; error?: string } {
  try {
    const id = localStorage.getItem(key(uri))
    if (id === null || /^[\w-]{11}$/.test(id)) return { id }
    return { id: null, error: 'Invalid local preference. Choose a video to replace it.' }
  } catch {
    return { id: null, error: 'This browser blocked local preferences.' }
  }
}

export function remember(uri: string, id: string | null) {
  if (id === null) localStorage.removeItem(key(uri))
  else localStorage.setItem(key(uri), id)
}
