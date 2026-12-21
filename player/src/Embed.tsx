import { useEffect, useRef, useState } from 'react'

type Player = { destroy: () => void }
type Api = {
  Player: new (
    target: HTMLElement,
    options: {
      videoId: string
      playerVars: { origin: string; playsinline: number }
      events: { onReady: () => void; onError: () => void }
    },
  ) => Player
}

declare global {
  interface Window {
    YT?: Api
    onYouTubeIframeAPIReady?: () => void
  }
}

let loading: Promise<Api> | undefined
function youtube() {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (loading) return loading
  loading = new Promise<Api>((resolve, reject) => {
    const script = document.createElement('script')
    const timeout = setTimeout(fail, 12000)
    function fail() {
      clearTimeout(timeout)
      script.remove()
      loading = undefined
      reject(new Error('Could not load YouTube.'))
    }
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timeout)
      if (window.YT?.Player) resolve(window.YT)
      else fail()
    }
    script.onerror = fail
    script.src = 'https://www.youtube.com/iframe_api'
    document.head.append(script)
  })
  return loading
}

export function Embed({ id }: { id: string }) {
  const host = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const container = host.current!
    let active = true
    let player: Player | undefined
    function onError() {
      if (active) setFailed(true)
    }
    const timeout = setTimeout(onError, 20000)
    youtube()
      .then((api) => {
        if (!active) return
        const target = document.createElement('div')
        container.append(target)
        player = new api.Player(target, {
          videoId: id,
          playerVars: { origin: location.origin, playsinline: 1 },
          events: { onReady: () => clearTimeout(timeout), onError },
        })
      })
      .catch(onError)
    return () => {
      active = false
      clearTimeout(timeout)
      player?.destroy()
      container.replaceChildren()
    }
  }, [id, attempt])
  return (
    <>
      <div className="embed" ref={host} />
      {failed && (
        <p role="alert">
          YouTube couldn’t load this video.{' '}
          <button
            className="link"
            onClick={() => {
              setFailed(false)
              retry(attempt + 1)
            }}
          >
            Retry video
          </button>{' '}
          or choose another link.
        </p>
      )}
    </>
  )
}
