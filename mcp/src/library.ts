import { artist, release, track } from './generated/uk/co/jedthompson/music/library.js'
import {
  pages,
  publicReader,
  RepositoryError,
  resolveRepository,
  type ReadJson,
  type Repository,
  type testHandle,
} from './repository.js'
import { parseSave, type Collection, type Save } from './saves.js'

async function readCollection(repo: Repository, collection: Collection, read: ReadJson) {
  const saves = new Map<string, Save>()
  const issues: string[] = []
  let skipped = 0

  try {
    for await (const records of pages(repo, collection.$type, read)) {
      for (const input of records) {
        const save = parseSave(input, repo.did, collection)
        if (!save || saves.has(save.uri)) skipped++
        else saves.set(save.uri, save)
      }
    }
  } catch (error) {
    issues.push(error instanceof RepositoryError ? error.message : 'Could not read a page')
  }

  if (skipped) {
    const noun = skipped === 1 ? 'record' : 'records'
    issues.push(`Skipped ${skipped} malformed or repeated ${noun}`)
  }
  return {
    saves: [...saves.values()],
    issues: issues.map((message) => ({ collection: collection.$type, message })),
  }
}

export async function getLibrary(
  handle: typeof testHandle,
  request: typeof fetch,
  signal: AbortSignal,
) {
  const read = publicReader(request, signal)
  const repo = await resolveRepository(handle, read)
  const [artists, releases, tracks] = await Promise.all([
    readCollection(repo, artist.main, read),
    readCollection(repo, release.main, read),
    readCollection(repo, track.main, read),
  ])
  const issues = [...artists.issues, ...releases.issues, ...tracks.issues]

  return {
    handle,
    did: repo.did,
    complete: issues.length === 0,
    issues,
    artists: artists.saves,
    releases: releases.saves,
    tracks: tracks.saves,
  }
}
