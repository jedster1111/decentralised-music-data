import { credit, resolveSource, savedRecording } from './catalogue.js'
import { bindClip, stop } from './playback.js'

const byId = (id) => document.getElementById(id)
const play = byId('play')
const source = byId('source')
const scenario = byId('scenario')
const outage = byId('outage')
const refresh = byId('refresh')
const player = document.querySelector('.player')
let selected
let controls = 'idle'

async function get(path) {
  const response = await fetch(path)
  if (!response.ok) throw new Error('Could not read ' + path)
  return response.json()
}

function setBusy(busy) {
  for (const button of byId('saves').children) button.disabled = busy
  refresh.disabled = busy
  scenario.disabled = outage.disabled = busy || controls !== 'ready'
}

// These are the demo controls. Neither reading the library nor resolving a
// recording should depend on them.
async function loadControls() {
  if (controls === 'loading') return
  controls = 'loading'
  const error = byId('controls-error')
  try {
    const band = await get('/api/simulation')
    scenario.value = band.scenario
    outage.checked = band.outage
    controls = 'ready'
    error.hidden = true
  } catch {
    controls = 'unavailable'
    error.hidden = false
    error.textContent = 'Simulation controls unavailable. Refresh to retry.'
  }
  scenario.disabled = outage.disabled = refresh.disabled || controls !== 'ready'
}

function invalidate() {
  setBusy(true)
  stop()
  play.disabled = true
  play.onclick = null
  byId('recording').textContent = 'Refresh to read the current listing.'
  byId('media').textContent = 'No source selected.'
  source.textContent = 'Checking the catalogue…'
}

function showSource(recording) {
  byId('recording').textContent = recording ? JSON.stringify(recording, null, 2) : 'Unreadable'
  const clip = resolveSource(recording)
  if (clip.kind === 'listed') {
    source.textContent = clip.name
    byId('media').textContent = clip.name + ' · ' + clip.path
    bindClip(play, clip, byId('time'), byId('progress'), source, 'saved track')
  } else if (clip.kind === 'empty') {
    source.textContent = 'The band lists no current source for this recording.'
  } else if (clip.kind === 'unknown') {
    source.textContent = 'Can’t read the recording. Availability unknown. Refresh to retry.'
  } else {
    source.textContent = 'This player doesn’t support ' + clip.provider + '.'
  }
}

async function selectTrack({ uri, value }) {
  invalidate()
  selected = uri
  for (const button of byId('saves').children) {
    button.setAttribute('aria-pressed', String(button.value === uri))
  }
  player.hidden = false
  byId('title').textContent = value.title
  byId('artist').textContent = credit(value)
  byId('album').textContent = value.release?.title ?? ''
  byId('save-uri').textContent = uri
  byId('save').textContent = JSON.stringify(value, null, 2)
  const address = savedRecording(value)
  byId('recording-uri').textContent = address
  try {
    const result = address && (await get('/api/recording?uri=' + encodeURIComponent(address)))
    showSource(result?.uri === address ? result?.value : null)
  } catch {
    showSource(null)
  } finally {
    setBusy(false)
  }
}

function trackButton(save) {
  const { value } = save
  const button = document.createElement('button')
  button.textContent = value.title
  button.value = save.uri
  const info = document.createElement('small')
  info.textContent = [credit(value), value.release?.title].filter(Boolean).join(' · ')
  button.append(info)
  button.onclick = () => selectTrack(save)
  return button
}

async function load() {
  invalidate()
  loadControls()
  try {
    const saves = await get('/api/library')
    byId('notice').textContent = saves.length
      ? 'Select a track to check the band’s current sources.'
      : 'Your library is empty. Save a track in the library manager first.'
    byId('saves').replaceChildren(...saves.map(trackButton))
    const current = saves.find(({ uri }) => uri === selected)
    player.hidden = !current
    if (current) await selectTrack(current)
  } catch {
    player.hidden = true
    byId('saves').replaceChildren()
    byId('notice').textContent = 'Couldn’t read your library. Refresh to retry.'
  } finally {
    setBusy(false)
  }
}

async function simulate(change) {
  invalidate()
  try {
    const response = await fetch('/api/simulation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(change),
    })
    if (!response.ok) throw new Error('Could not change simulation')
    source.textContent = 'Simulation changed. Refresh the catalogue to check your save.'
  } catch {
    byId('notice').textContent = 'Couldn’t confirm the change. Refresh to check.'
  } finally {
    setBusy(false)
  }
}

byId('inspect').onclick = () => document.querySelector('dialog').showModal()
scenario.onchange = () => simulate({ scenario: scenario.value })
outage.onchange = () => simulate({ outage: outage.checked })
refresh.onclick = load
load()
