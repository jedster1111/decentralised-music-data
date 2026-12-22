import { test, expect } from 'vitest'
import { appleSong } from './providers'
const url = 'https://music.apple.com/gb/song/281953327'
test('only direct HTTPS song links generate an Apple frame for that storefront and ID', () => {
  const embed = 'https://embed.music.apple.com/gb/song/281953327'
  expect(appleSong(url)).toEqual({ url, embed })
  expect(appleSong(url.replace('/song/', '/song/windowlicker/'))?.embed).toBe(embed)
  for (const other of [
    null,
    {},
    url.replace('https:', 'http:'),
    url.replace('.com', '.com.example'),
    url.replace('.com', '.com@elsewhere.example'),
    url.replace('song', 'album'),
    url.replace('song', 'artist'),
    url.replace('/song/', '/song/%2e%2e/'),
    url + '/more',
    url + '#id',
    url + '?i=2',
    url + 'x',
    'https://music.apple.com/gb/song/0',
  ])
    expect(appleSong(other)).toBeUndefined()
})
