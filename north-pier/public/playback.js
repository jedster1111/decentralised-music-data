import { freshMediaUrl } from './catalogue.js'

let active

export function stop() {
  if (!active) return
  const { audio, update } = active
  active = null
  audio.pause()
  audio.removeAttribute('src')
  audio.load()
  audio.remove()
  update()
}

export function bindClip(button, clip, clock, progress, notice, label) {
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
    audio.src = freshMediaUrl(clip)
    function failed() {
      if (active?.audio !== audio) return
      stop()
      notice.textContent =
        clip.name + ' is listed but couldn’t play. Refresh the catalogue or press play to retry.'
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
