import nude from '../apps/player/search/nude.test.json' with { type: 'json' }
import pixies from '../apps/player/search/pixies.test.json' with { type: 'json' }
import { track, live, radiohead } from '../apps/player/search/recordingFixtures.ts'

const queen = { name: 'Queen', artist: { id: '0383dadf-2a4e-4d10-a46a-e9e041da8eb3' } }
const rainbows = {
  id: '6e335887-60ba-38f0-95af-fae7774336bf',
  title: 'In Rainbows',
  'artist-credit': track['artist-credit'],
  'primary-type': 'Album',
  'first-release-date': '2007',
}
const pressure = {
  id: 'bdaeec2d-94f1-46b5-91f3-340ec6939c66',
  title: 'Under Pressure',
  'artist-credit': [{ ...queen, joinphrase: ' & ' }, { name: 'David Bowie' }],
  'primary-type': 'Single',
  'first-release-date': '1981',
}
const appearance = (group) => ({ status: 'Official', title: group.title, 'release-group': group })

// The review fixture includes illustrative labels. Keep them out of publishable search results.
export const starterCatalogue = {
  artists: [
    { id: radiohead, name: 'Radiohead', type: 'Group' },
    { id: queen.artist.id, name: queen.name, type: 'Group' },
  ],
  recordings: [
    ...nude.recordings.map((row) => ({
      ...row,
      'artist-credit': rainbows['artist-credit'],
      releases: row.releases.map((release) =>
        release.title === rainbows.title ? { ...release, 'release-group': rainbows } : release,
      ),
    })),
    ...pixies.recordings,
    { ...track, releases: [appearance(rainbows)] },
    {
      id: live.id,
      title: live.title,
      length: live.length,
      'artist-credit': live['artist-credit'],
      releases: live.releases,
    },
    {
      id: 'b1a9c0e9-d987-4042-ae91-78d6a3267d69',
      title: 'Bohemian Rhapsody',
      'artist-credit': [queen],
    },
    {
      id: '32c7e292-14f1-4080-bddf-ef852e0a4c59',
      title: pressure.title,
      'artist-credit': pressure['artist-credit'],
      releases: [appearance(pressure)],
    },
  ],
  'release-groups': [rainbows, pressure],
}
