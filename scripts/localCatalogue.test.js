import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { catalogueSearch } from './localCatalogue.js'
import { parseArtists, parseResults, parseReleaseGroups } from '../src/search/musicbrainz.ts'

let directory
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'music-catalogue-'))
})
afterEach(async () => {
  await rm(directory, { recursive: true })
})

test('local searches use readable samples without a cooldown or live fallback', async () => {
  const request = vi.fn()
  const search = await catalogueSearch('development', directory, request)
  const tracks = parseResults((await search(' NUD ', 'radio')).body)
  expect(tracks.matches).toHaveLength(16)
  expect(tracks.skipped).toBe(0)
  expect((await search('where is my mind')).body.count).toBe(3)
  expect((await search('Radiohead')).body.count).toBe(18)
  expect((await search('Nude', 'Queen')).body.count).toBe(0)
  expect((await search('missing')).body.count).toBe(0)
  expect((await search(' ', ' ')).status).toBe(400)
  expect((await search('x'.repeat(201))).status).toBe(400)
  const releases = parseReleaseGroups((await search('', 'bowie', 'release')).body)
  expect(releases.matches[0].value.artistCredits.map((part) => part.name)).toEqual([
    'Queen',
    'David Bowie',
  ])
  expect((await search('rain', '', 'release')).body.count).toBe(1)
  const artists = parseArtists((await search('', 'que', 'artist')).body)
  expect(artists.matches.map((match) => match.value.name)).toEqual(['Queen'])
  expect((await search('Queen', '', 'artist')).status).toBe(400)
  expect(request).not.toHaveBeenCalled()
})

test('recorded pages survive restart, remain searchable and merge by entity ID', async () => {
  const row = { id: 'f74b48a6-5a60-4b5a-864d-3ecb7e983c31', title: 'Captured example' }
  const request = vi.fn(async (url) =>
    Response.json(
      url.pathname.endsWith('recording') ? { recordings: [row] } : { 'release-groups': [row] },
    ),
  )
  for (const [title, kind] of [
    ['first', 'track'],
    ['second', 'track'],
    ['first', 'release'],
  ]) {
    const record = await catalogueSearch('record', directory, request)
    expect((await record(title, '', kind)).status).toBe(200)
    expect((await record('other')).status).toBe(429)
  }
  expect(request).toHaveBeenCalledTimes(3)
  const search = await catalogueSearch('development', directory)
  expect((await search('capt')).body).toEqual({ count: 1, recordings: [row] })
  expect((await search('capt', '', 'release')).body['release-groups']).toEqual([row])
})

test('live searches and unsuccessful recordings leave no files', async () => {
  const live = await catalogueSearch('live', directory, async () =>
    Response.json({ recordings: [] }),
  )
  expect((await live('Nude')).body.recordings).toEqual([])
  const record = await catalogueSearch(
    'record',
    directory,
    async () => new Response(null, { status: 503 }),
  )
  expect((await record('Nude')).status).toBe(503)
  expect(await readdir(directory)).toEqual([])
})
