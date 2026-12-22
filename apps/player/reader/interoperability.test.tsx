// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import {
  a,
  aFirst,
  aLast,
  aOnly,
  ambiguous,
  b,
  badMix,
  broad,
  cases,
  confirmed,
  conventional,
  did,
  direct,
  exact,
  handle,
  mb,
  numericDomain,
  recordingUri,
  repository,
  type Scenario,
} from '../../../interop/fixtures'
import { describe } from '../library/display'
import type { LibraryResult } from '../library/LibraryReader'
import { LibraryView } from '../library/LibraryView'
import { indexSaves, membershipFor, type SaveIndex } from '../library/membership'
import { useLibrary } from '../library/useLibrary'
import { ResultRows } from '../search/ResultRows'
import { parseResults } from '../search/musicbrainz'
import { requestedScope } from '../session/oauth'
import { pdsLibraryReader } from './pdsLibraryReader'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test.each([...cases, numericDomain.manager])(
  'repository and membership · $name',
  async (scenario) => {
    const repo = repository(scenario)
    vi.stubGlobal('fetch', repo.request)
    const library = await pdsLibraryReader.loadLibrary(handle, new AbortController().signal)
    repo.verify()
    const { saves, warnings } = library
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
    for (const [id, reference] of [
      [exact, mb],
      [broad, 'musicbrainz.org:' + broad],
      [recordingUri, recordingUri],
    ]) {
      const { existing, confirmedAbsent } = membershipFor({ index, status }, id)
      const matches = expected(reference)
      expect(existing?.map((save) => save.source?.uri) ?? []).toEqual(matches)
      expect(confirmedAbsent).toBe(!warnings.length && !matches.length)
    }
    if (import.meta.env.MODE === 'interop') showIndex(scenario, library, index)
  },
)

function showIndex(scenario: Scenario, { saves, warnings }: LibraryResult, index: SaveIndex) {
  if (scenario === numericDomain.manager) {
    console.log(
      saves.map(({ value }) => describe(value).title),
      '· warnings',
      warnings.length,
    )
  }
  if (scenario === ambiguous) {
    for (const [id, matches] of index) {
      console.log(id, '→', matches.map((save) => save.source?.uri.split('/').pop()).join(', '))
    }
  }
}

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

test.each([aOnly, aFirst, aLast, conventional, badMix, direct])(
  'manager · $name',
  async (scenario) => {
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
    const trial = Boolean(value.catalogueIds?.includes(a))
    expect(summary.textContent.includes('Recording AT URI')).toBe(trial || scenario === direct)
    expect(Boolean(screen.queryByText('Remove from library'))).toBe(!trial)
    expect(Boolean(screen.queryByText('Remove release from public track'))).toBe(
      scenario === conventional,
    )
    if (scenario === badMix) {
      screen.getByText(/Skipped 1 record/)
      expect(details).not.toContain(confirmed.uri)
    }
    if (scenario !== aOnly && scenario !== direct)
      expect(screen.queryByText('Add to library')).toBeNull()
    expect(write).not.toHaveBeenCalled()
    repo.verify()
    if (import.meta.env.MODE === 'interop') showManager(scenario, summary, details)
  },
)

function showManager(scenario: Scenario, summary: Element, details: string) {
  const title = summary.querySelector('.title')!.firstChild!.textContent
  const label = summary.querySelector('.source')!.textContent
  const membership = screen.queryByText(/In library/)
  console.log(scenario.name, '·', title, '·', label, membership?.textContent ?? '')
  if (scenario === aOnly) console.log(details)
  if (scenario === badMix) console.log(screen.getByText(/Skipped 1 record/).textContent)
}
