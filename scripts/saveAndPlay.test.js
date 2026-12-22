// @vitest-environment jsdom
import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { LocalManager } from '../demos/local-manager/LocalManager'
import { readRecording, releases } from '../demos/north-pier/fixtures'
import player from '../demos/north-pier/public/library.html?raw'

const { document, DOMParser } = globalThis
const a = releases[0].tracks[2]
const b = releases[2].tracks[2]
const library = '/api/library'
const recordingPath = (uri) => '/api/recording?uri=' + encodeURIComponent(uri)

afterEach(() => {
  cleanup()
  document.body.replaceChildren()
  vi.unstubAllGlobals()
  vi.resetModules()
})

function simulation(failure) {
  const saves = []
  const writes = []
  const reads = []
  const band = { scenario: 'original', outage: false }
  const catalogue = new Map([['/api/releases', releases]])
  for (const uri of releases.flatMap((release) => release.tracks)) {
    catalogue.set(recordingPath(uri), { uri, value: readRecording(uri, 'original').value })
  }

  function postTrack(body) {
    const record = JSON.parse(body)
    writes.push(record)
    if (failure === 'rejected') return new Response(null, { status: 500 })
    if (failure !== 'missing') saves.push(record)
    return new Response(null, { status: 201 })
  }

  const unexpected = []
  vi.stubGlobal('fetch', async (path, options) => {
    if (options?.method === 'POST' && path === library) return postTrack(options.body)
    if (!options) {
      reads.push(path)
      if (path === library) return Response.json(saves)
      if (path === '/api/simulation')
        return Response.json(band, { status: failure === 'controls' ? 503 : 200 })
      if (catalogue.has(path)) {
        if (band.outage) return new Response(null, { status: 503 })
        return Response.json(catalogue.get(path))
      }
    }
    unexpected.push(path)
    throw new Error('Unexpected request')
  })
  // Failed requests can be caught in either UI. Check outside both apps.
  return { band, saves, writes, reads, verify: () => expect(unexpected).toEqual([]) }
}

async function openManager() {
  render(createElement(LocalManager))
  return screen.findByRole('button', { name: 'Save North Pier' })
}

async function openPlayer() {
  document.body.innerHTML = new DOMParser().parseFromString(player, 'text/html').body.innerHTML
  await import('../demos/north-pier/public/library.js')
  return screen.findByRole('button', { name: /North Pier.*The Tide Tables.*Low Water/ })
}

function changeRelease(index) {
  fireEvent.change(screen.getByRole('combobox', { name: 'Release' }), {
    target: { value: String(index) },
  })
}

test('save from the album, close the manager and select that save in a fresh player during an outage', async () => {
  const { saves, writes, reads, band, verify } = simulation()
  const save = await openManager()
  expect(saves).toEqual([])
  expect(screen.getAllByRole('listitem')[2].textContent).toContain('North Pier')
  fireEvent.click(save)
  await screen.findByText('In library')
  expect(reads.at(-1)).toBe(library)
  expect(writes).toHaveLength(1)
  expect(saves).toEqual([
    {
      uri: expect.stringMatching(
        /^at:\/\/did:web:listener\.example\/uk\.co\.jedthompson\.music\.library\.track\/[a-z2-7]{13}$/,
      ),
      value: {
        $type: 'uk.co.jedthompson.music.library.track',
        title: 'North Pier',
        artistCredits: [{ name: 'The Tide Tables' }],
        catalogueIds: [a],
        release: { title: 'Low Water' },
        savedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT.+Z$/),
      },
    },
  ])
  const [{ uri, value }] = saves
  expect(document.querySelector('pre').textContent).toContain(uri)
  changeRelease(1)
  screen.getByText('In library')
  changeRelease(2)
  expect(screen.queryByText('In library')).toBeNull()
  screen.getByRole('button', { name: 'Save North Pier (2030 Remaster)' })
  cleanup()

  band.outage = true
  reads.length = 0
  const saved = await openPlayer()
  expect(reads).toEqual(['/api/simulation', library])
  expect(document.querySelector('.player').hidden).toBe(true)
  fireEvent.click(saved)
  await screen.findByText(/Availability unknown/)
  expect(document.getElementById('save-uri').textContent).toBe(uri)
  expect(JSON.parse(document.getElementById('save').textContent)).toEqual(value)
  expect(document.getElementById('recording-uri').textContent).toBe(a)
  expect(document.getElementById('play').disabled).toBe(true)
  band.outage = false
  fireEvent.click(screen.getByText('Refresh catalogue'))
  await screen.findByText('Harbour Audio')
  expect(document.getElementById('play').disabled).toBe(false)
  expect(reads.filter((path) => path.includes('recording'))).toEqual([
    recordingPath(a),
    recordingPath(a),
  ])
  verify()
})

test('a failed simulation control read never hides the library or blocks playback and refresh', async () => {
  const { verify } = simulation('controls')
  fireEvent.click(await openManager())
  await screen.findByText('In library')
  cleanup()
  fireEvent.click(await openPlayer())
  await screen.findByText('Harbour Audio')
  expect(document.getElementById('scenario').disabled).toBe(true)
  expect(document.getElementById('play').disabled).toBe(false)
  fireEvent.click(screen.getByText('Refresh catalogue'))
  await screen.findByText('Harbour Audio')
  expect(document.getElementById('play').disabled).toBe(false)
  verify()
})

test('a stale single view checks the latest library and keeps the first date, address and album', async () => {
  const { saves, writes, verify } = simulation()
  await openManager()
  changeRelease(1)
  const uri = 'at://did:web:listener.example/uk.co.jedthompson.music.library.track/3jzfcijpj2z2a'
  saves.push({
    uri,
    value: {
      $type: 'uk.co.jedthompson.music.library.track',
      title: 'North Pier',
      catalogueIds: [a],
      release: { title: 'Low Water' },
      savedAt: '2026-02-01T00:00:00.000Z',
    },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Save North Pier' }))
  await screen.findByText('In library')
  expect(writes).toEqual([])
  expect(document.querySelector('pre').textContent).toBe(
    uri + '\n\n' + JSON.stringify(saves[0].value, null, 2),
  )
  verify()
})

test('a second save keeps ordered credits and never copies artist DIDs or playback data', async () => {
  const { saves, verify } = simulation()
  await openManager()
  fireEvent.click(screen.getByRole('button', { name: 'Save The Crossing' }))
  await screen.findByText('In library')
  expect(saves[0].value.artistCredits).toEqual([
    { name: 'The Tide Tables', joinPhrase: ' feat. ' },
    { name: 'Kai', catalogueIds: ['catalogue.example:artist-42'] },
  ])
  changeRelease(2)
  fireEvent.click(screen.getByRole('button', { name: 'Save North Pier (2030 Remaster)' }))
  await screen.findByText(/Open a track/)
  await screen.findByText(/Low Water \(Anniversary Edition\)/, { selector: 'small' })
  expect(saves[1].uri).not.toBe(saves[0].uri)
  expect(saves[1].value.catalogueIds).toEqual([b])
  verify()
})

test.each(['rejected', 'missing'])('a %s write never appears saved', async (failure) => {
  const { saves, writes, verify } = simulation(failure)
  fireEvent.click(await openManager())
  await screen.findByRole('alert')
  expect(writes).toHaveLength(1)
  expect(saves).toEqual([])
  expect(screen.queryByText('In library')).toBeNull()
  expect(document.querySelector('details')).toBeNull()
  verify()
})
