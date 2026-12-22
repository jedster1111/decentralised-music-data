import { credit, readCatalogue, resolveSource, savedRecording } from './catalogue.js'

const byId = (id) => document.getElementById(id)
const play = byId('play')
const source = byId('source')
const scenario = byId('scenario')
const refresh = byId('refresh')

let save
let lastProvider
let active

function stop() {
  if (!active) return
  const { audio, update } = active
  active = null
  audio.pause()
  audio.removeAttribute('src')
  audio.load()
  audio.remove()
  update()
}

function bindClip(button, clip, clock, progress, notice, label) {
  const message = notice.textContent
  function update() {
    const current = active?.audio.currentTime ?? 0
    const playing = active && !active.audio.paused
    button.setAttribute('aria-label', (playing ? 'Pause ' : 'Play ') + label)
    button.classList.toggle('playing', Boolean(playing))
    clock.textContent = '0:' + String(Math.floor(current)).padStart(2, '0')
    progress.value = current
  }

  function start() {
    stop()
    const audio = document.createElement('audio')
    document.body.append(audio)
    active = { button, audio, update }
    // A browser can reuse buffered media even with no-store. Make each new play
    // contact the distributor. Pause and resume keep this same audio element.
    audio.src = clip.path + '?play=' + crypto.randomUUID()
    function failed() {
      if (active?.audio !== audio) return
      stop()
      notice.textContent = clip.name + ' is listed but couldn’t play. Press play to retry.'
    }
    for (const event of ['timeupdate', 'play', 'pause', 'ended']) {
      audio.addEventListener(event, () => {
        if (active?.audio === audio) update()
      })
    }
    audio.onerror = failed
    notice.textContent = message
    audio.play().catch(failed)
  }

  button.disabled = false
  button.onclick = () => {
    if (active?.button !== button || active.audio.ended) start()
    else if (active.audio.paused) active.audio.play().catch(active.audio.onerror)
    else active.audio.pause()
  }
}

function showStudio(recording) {
  const clip = resolveSource(recording)
  if (clip.kind === 'listed') {
    const changed = lastProvider && lastProvider !== clip.name
    source.textContent = changed ? lastProvider + ' → ' + clip.name : clip.name
    lastProvider = clip.name
    bindClip(play, clip, byId('time'), byId('progress'), source, 'saved track')
    return
  }
  lastProvider = null
  if (clip.kind === 'unknown') {
    source.textContent = 'Can’t read the recording. Availability unknown. Refresh to retry.'
  } else if (clip.kind === 'empty') {
    source.textContent = 'The band lists no current source for the studio recording.'
  } else {
    source.textContent = 'This player doesn’t support ' + clip.provider + '.'
  }
}

function element(tag, content, className) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (content) node.textContent = content
  return node
}

function addRemaster(row, clip) {
  const button = element('button', '', 'remaster')
  button.id = 'remaster'
  button.setAttribute('aria-label', 'Play remaster')
  const info = element('div', '', 'sample')
  const notice = element('span', 'B · ' + clip.name)
  notice.setAttribute('role', 'status')
  const clock = element('span', '0:00')
  const progress = element('progress')
  progress.setAttribute('aria-label', 'Remaster playback')
  progress.max = 20
  progress.value = 0
  info.append(notice, clock, progress)
  row.append(button, info)
  bindClip(button, clip, clock, progress, notice, 'remaster')
}

function trackRow({ recording, uri, saved }, index) {
  const row = element('li')
  const title = recording?.title ?? (saved ? save.value.title : 'Recording unavailable')
  const name = element('span', title)
  if (recording?.artistCredits.length > 1) name.append(element('small', credit(recording)))
  row.append(element('span', String(index + 1).padStart(2, '0'), 'number'), name)
  const clip = resolveSource(recording)
  if (saved) {
    row.className = 'saved'
    row.append(element('strong', 'Saved'))
  } else if (
    uri === 'at://did:web:tidetables.example/example.music.recording/B' &&
    clip.kind === 'listed'
  ) {
    addRemaster(row, clip)
  }
  return row
}

function releaseCard({ title, tracks }) {
  const card = element('article')
  const heading = element('div', '', 'release')
  const image = element('img')
  image.src = '/cover.svg'
  image.alt = ''
  const description = element('div')
  const count = tracks.length === 1 ? 'Single · 1 track' : 'Album · ' + tracks.length + ' tracks'
  description.append(element('h3', title), element('p', count))
  heading.append(image, description)
  const list = element('ol')
  list.append(...tracks.map(trackRow))
  card.append(heading, list)
  return card
}

async function get(path) {
  const response = await fetch(path)
  if (!response.ok) throw new Error('Failed to read ' + path)
  return response.json()
}

function showSave({ uri, value }) {
  byId('title').textContent = value.title
  byId('artist').textContent = credit(value)
  byId('album').textContent = value.release?.title ?? ''
  byId('save-uri').textContent = uri
  byId('save').textContent = JSON.stringify(value, null, 2)
  byId('recording-uri').textContent = savedRecording(value)
  byId('inspect').disabled = false
}

function invalidate() {
  stop()
  play.disabled = true
  play.onclick = null
  if (byId('remaster')) byId('remaster').disabled = true
  refresh.disabled = true
  scenario.disabled = true
  byId('recording').textContent = 'Refresh to read the current listing.'
  source.textContent = 'Checking the catalogue…'
}

async function refreshCatalogue() {
  invalidate()
  try {
    scenario.value = await get('/api/simulation')
    save ??= await get('/api/save')
    showSave(save)
    const catalogue = await readCatalogue(save.value, get)
    byId('recording').textContent = catalogue.recording
      ? JSON.stringify(catalogue.recording, null, 2)
      : 'Unreadable'
    byId('shelves').replaceChildren(...catalogue.releases.map(releaseCard))
    showStudio(catalogue.recording)
  } catch {
    source.textContent = 'Cannot reach the demo. Refresh to retry.'
  } finally {
    refresh.disabled = false
    scenario.disabled = false
  }
}

async function simulate() {
  invalidate()
  try {
    const response = await fetch('/api/simulation', {
      method: 'POST',
      headers: { 'x-scenario': scenario.value },
    })
    if (!response.ok) throw new Error('Simulation failed')
    source.textContent = 'Band listing changed. Refresh the catalogue to check your save.'
  } catch {
    source.textContent = 'Couldn’t confirm the change. Refresh to check.'
  } finally {
    refresh.disabled = false
    scenario.disabled = false
  }
}

byId('inspect').onclick = () => document.querySelector('dialog').showModal()
scenario.onchange = simulate
refresh.onclick = refreshCatalogue
refreshCatalogue()
