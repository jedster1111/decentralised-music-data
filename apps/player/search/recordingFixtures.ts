export const id = 'f74b48a6-5a60-4b5a-864d-3ecb7e983c31'
export const title = 'Weird Fishes/Arpeggi'
export const radiohead = 'a74b1b7f-71a5-4011-9441-d0b5e4122711'
export const track = {
  id,
  title,
  'artist-credit': [{ name: 'Radiohead', artist: { id: radiohead } }],
  length: 318000,
  'first-release-date': '2007-10-10',
  releases: [
    {
      title: 'Hits',
      'release-group': { 'primary-type': 'Album', 'secondary-types': ['Compilation'] },
    },
    {
      title: 'In Rainbows (edition)',
      'release-group': { title: 'In Rainbows', 'primary-type': 'Album' },
    },
    { title: 'In Rainbows' },
    { title: 'Hits' },
  ],
}

export const live = {
  ...track,
  id: 'c01875b4-0928-41e8-9002-a6dba4f4fe2e',
  length: 340000,
  disambiguation: 'Live session',
  releases: [{ title: 'From the Basement' }],
}
