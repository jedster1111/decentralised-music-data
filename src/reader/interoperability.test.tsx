// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import {
  a,
  aFirst,
  aLast,
  aOnly,
  b,
  badMix,
  broad,
  cases,
  confirmed,
  conventional,
  did,
  exact,
  handle,
  mb,
  repository,
} from '../../interop/fixtures'
import { LibraryView } from '../library/LibraryView'
import { indexSaves, membershipFor } from '../library/membership'
import { useLibrary } from '../library/useLibrary'
import { ResultRows } from '../search/ResultRows'
import { parseResults } from '../search/musicbrainz'
import { requestedScope } from '../session/oauth'
import { pdsLibraryReader } from './pdsLibraryReader'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test.each(cases)('repository and membership · $name', async (scenario) => {
  const repo = repository(scenario)
  vi.stubGlobal('fetch', repo.request)
  const { saves, warnings } = await pdsLibraryReader.loadLibrary(
    handle,
    new AbortController().signal,
  )
  repo.verify()
  const { kept, skipped } = scenario
  expect(saves.map(({ source, value }) => ({ ...source, value }))).toEqual(kept)
  expect(warnings).toEqual(skipped.map(({ uri }) => 'Invalid key or record at ' + uri))

  const index = indexSaves('track', saves)
  const identifiers = kept.flatMap(({ value }) => value.catalogueIds ?? [])
  expect(new Set(index.keys())).toEqual(new Set(identifiers))
  const status = warnings.length ? 'incomplete' : 'complete'
  const expected = (id: string) =>
    kept.filter(({ value }) => value.catalogueIds?.includes(id)).map(({ uri }) => uri)
  for (const id of [a, b, ...identifiers]) {
    expect(index.get(id)?.map((save) => save.source?.uri) ?? []).toEqual(expected(id))
  }
  for (const id of [exact, broad]) {
    const { existing, confirmedAbsent } = membershipFor({ index, status }, id)
    const matches = expected('musicbrainz.org:' + id)
    expect(existing?.map((save) => save.source?.uri) ?? []).toEqual(matches)
    expect(confirmedAbsent).toBe(!warnings.length && !matches.length)
  }
})

const write = vi.fn()
const account = { did, scope: requestedScope, fetch: write }
const search = parseResults({ recordings: [{ id: exact, title: 'North Pier' }] })

function Manager() {
  const library = useLibrary(account)
  return (
    <>
      <LibraryView library={library} />
      <ResultRows
        kind="track"
        library={library}
        visible={search.matches}
        selected={exact}
        setSelected={() => {}}
      />
    </>
  )
}

test.each([aOnly, aFirst, aLast, conventional, badMix])('manager · $name', async (scenario) => {
  const repo = repository(scenario, true)
  vi.stubGlobal('fetch', repo.request)
  render(<Manager />)
  await screen.findByText('Tracks')
  const summary = document.querySelector('.track summary')!
  fireEvent.click(summary)
  const details = document.querySelector('.track pre')!.textContent
  const { uri, value } = scenario.kept[0]
  expect(details).toContain(uri)
  expect(details).toContain(JSON.stringify(value, null, 2))
  const membership = screen.queryByText(/In library/)
  expect(Boolean(membership)).toBe(value.catalogueIds?.includes(mb) ?? false)
  const recording = value.catalogueIds?.includes(a) ?? false
  expect(summary.textContent.includes('Recording AT URI')).toBe(recording)
  expect(Boolean(screen.queryByText('Remove from library'))).toBe(!recording)
  expect(Boolean(screen.queryByText('Remove release from public track'))).toBe(
    scenario === conventional,
  )
  if (scenario === badMix) {
    screen.getByText(/Skipped 1 record/)
    expect(details).not.toContain(confirmed.uri)
  }
  if (scenario !== aOnly) expect(screen.queryByText('Add to library')).toBeNull()
  expect(write).not.toHaveBeenCalled()
  repo.verify()
  if (import.meta.env.MODE === 'interop') {
    const label = summary.querySelector('.source')!.textContent
    console.log(scenario.name, '·', value.title, '·', label, membership?.textContent ?? '')
    if (scenario === aOnly) console.log(details)
    if (scenario === badMix) console.log(screen.getByText(/Skipped 1 record/).textContent)
  }
})
