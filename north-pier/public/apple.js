import { credit } from './catalogue.js'
import { readLibrary, readSource, recordingAddress } from './publicRecords.js'

const byId = (id) => document.getElementById(id)
const embed = byId('embed')
const source = byId('source')
const refresh = byId('refresh')
const selection = byId('selection')
let selected

function subtitle(value) {
  return [credit(value), value.release?.title].filter(Boolean).join(' · ')
}

function trackButton(save) {
  const button = document.createElement('button')
  button.textContent = save.value.title
  button.value = save.uri
  const info = document.createElement('small')
  info.textContent = subtitle(save.value)
  button.append(info)
  if (recordingAddress(save.value)) {
    const label = document.createElement('small')
    label.className = 'eyebrow'
    label.textContent = 'Artist catalogue'
    button.append(label)
  }
  button.onclick = () => select(save)
  return button
}

function showApple(apple) {
  const frame = document.createElement('iframe')
  frame.title = 'Apple Music player'
  frame.allow = 'autoplay; encrypted-media; fullscreen'
  frame.referrerPolicy = 'no-referrer'
  frame.src = apple.embed
  embed.replaceChildren(frame)
  const open = document.createElement('a')
  open.textContent = 'Open in Apple Music'
  open.href = apple.url
  open.target = '_blank'
  open.rel = 'noreferrer'
  // Apple owns the cross-origin playback controls and any playback errors.
  source.replaceChildren('If Apple can’t play the song here, try the direct link. ', open)
  byId('link').textContent = apple.url
}

async function select(save) {
  // Re-selecting the same save starts a new lookup too.
  const request = { uri: save.uri }
  selected = request
  embed.replaceChildren()
  for (const button of byId('saves').children)
    button.setAttribute('aria-pressed', String(button.value === save.uri))
  selection.hidden = false
  byId('title').textContent = save.value.title
  byId('details').textContent = subtitle(save.value)
  byId('save').textContent = JSON.stringify(save, null, 2)
  byId('recording').textContent = recordingAddress(save.value) ?? 'No supported recording address.'
  byId('link').textContent = 'No link selected.'
  source.textContent = 'Checking the publisher’s recording…'
  try {
    const result = await readSource(save.value)
    if (selected !== request) return
    if (result.record) byId('recording').textContent = JSON.stringify(result.record, null, 2)
    if (result.apple) showApple(result.apple)
    else source.textContent = result.message
  } catch {
    if (selected === request)
      source.textContent =
        'Couldn’t read the recording. Your save is intact. Select it again to retry.'
  }
}

async function load() {
  const previous = selected?.uri
  selected = undefined
  refresh.disabled = true
  embed.replaceChildren()
  selection.hidden = true
  byId('saves').replaceChildren()
  const notice = byId('notice')
  notice.textContent = 'Reading the public library…'
  try {
    const { saves, skipped } = await readLibrary()
    notice.textContent = saves.length
      ? 'Select a track to check its recording.'
      : 'No readable tracks.'
    if (skipped) notice.textContent += ' Skipped entries: ' + skipped
    byId('saves').replaceChildren(...saves.map(trackButton))
    const current = saves.find((save) => save.uri === previous)
    if (current) void select(current)
  } catch {
    notice.textContent = 'Couldn’t read the library. Refresh to retry.'
  } finally {
    refresh.disabled = false
  }
}

refresh.onclick = load
void load()
