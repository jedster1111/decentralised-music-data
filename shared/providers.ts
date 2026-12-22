// Only promote a direct song link. Album, artist and playlist IDs are different items.
export function appleSong(url: unknown) {
  if (typeof url !== 'string') return
  const song =
    /^https:\/\/music\.apple\.com\/([a-z]{2})\/song\/(?:[a-zA-Z0-9_-]+\/)?([1-9]\d*)$/.exec(url)
  if (!song) return
  const [, region, id] = song
  return { url, embed: 'https://embed.music.apple.com/' + region + '/song/' + id }
}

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
