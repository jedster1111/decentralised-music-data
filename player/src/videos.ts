import { credits, type Track } from './records'

function secureUrl(input: string) {
  const raw = input.trim()
  if (!/^https:\/\//i.test(raw) || /[\s\\]/.test(raw)) return
  const url = URL.parse(raw)
  if (!url || url.username || url.password || url.port) return
  return url
}

export function videoId(input: string) {
  const url = secureUrl(input)
  if (!url) return
  const { hostname, pathname } = url
  if (hostname === 'youtu.be') return /^\/([\w-]{11})$/.exec(pathname)?.[1]
  if (!['www.youtube.com', 'youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(hostname))
    return
  if (pathname === '/watch') {
    const ids = url.searchParams.getAll('v')
    if (ids.length === 1 && /^[\w-]{11}$/.test(ids[0])) return ids[0]
    return
  }
  return /^\/(?:shorts|embed|live)\/([\w-]{11})$/.exec(pathname)?.[1]
}

export function searchUrl(track: Track) {
  const query = [credits(track.artistCredits), track.title].filter(Boolean).join(' ')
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
