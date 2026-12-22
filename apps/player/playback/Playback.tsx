import { useEffect, useState } from 'react'
import { isPublisherRecording, loadRecording, type Recording } from '../../../shared/catalogue'
import { appleSong, videoId } from '../../../shared/providers'
import { collections, type Save, type Track } from '../library/library'
import { describe } from '../library/display'
import { YouTube } from './YouTube'
import { preference } from './videos'

type Selection = { uri: string; cid: string; value: Track }

export function Playback({ selected }: { selected?: Save }) {
  if (!selected?.source || selected.value.$type !== collections.track.$type)
    return (
      <div className="resting">
        <span className="caption">Player</span>
        <div className="vinyl" aria-hidden="true" />
        <h2>Choose a track</h2>
        <p>Select Listen to check the artist’s links or look for a video on YouTube.</p>
      </div>
    )
  const { title, credit, details } = describe(selected.value)
  const save = { ...selected.source, value: selected.value }
  const address = save.value.catalogueIds?.find(isPublisherRecording)
  return (
    <section aria-label="Track player">
      <span className="caption">Player</span>
      <h2>{title}</h2>
      <p>{[credit, details].filter(Boolean).join(' · ')}</p>
      {address ? <Published save={save} address={address} /> : <YouTube save={save} />}
      <details>
        <summary>Listener save</summary>
        <pre>{JSON.stringify(save, null, 2)}</pre>
      </details>
    </section>
  )
}

function Published({ save, address }: { save: Selection; address: string }) {
  const [entry, setEntry] = useState<Recording | null>()
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    loadRecording(address, signal)
      .then((result) => {
        if (!signal.aborted) setEntry(result)
      })
      .catch(() => {
        if (!signal.aborted) setEntry(null)
      })
    return () => controller.abort()
  }, [address])

  if (entry === undefined) return <p role="status">Checking the publisher’s recording…</p>
  if (!entry)
    return (
      <>
        <p role="alert">
          Couldn’t read the recording. Your save is intact. Select Listen again to retry.
        </p>
        <YouTube save={save} />
      </>
    )
  return (
    <>
      <Sources save={save} sources={entry.song.sources} />
      <details>
        <summary>Publisher recording</summary>
        <pre>{JSON.stringify({ uri: entry.uri, cid: entry.cid, value: entry.song }, null, 2)}</pre>
      </details>
    </>
  )
}

function Sources({ save, sources }: { save: Selection; sources: { url: string }[] }) {
  const [useVideo, setUseVideo] = useState(() => !!preference(save.uri).id)
  const apple = sources.map((source) => appleSong(source.url)).find(Boolean)
  const videos = [...new Set(sources.flatMap(({ url }) => videoId(url) ?? []))]
  return (
    <>
      {!apple && !videos.length && (
        <p>
          {sources.length
            ? 'No supported streaming links.'
            : 'The publisher lists no current sources for this recording.'}
        </p>
      )}
      {apple && (
        <div className="actions">
          <button aria-pressed={!useVideo} onClick={() => setUseVideo(false)}>
            Apple Music
          </button>
          <button aria-pressed={useVideo} onClick={() => setUseVideo(true)}>
            YouTube
          </button>
        </div>
      )}
      {apple && !useVideo ? (
        <>
          <iframe
            title="Apple Music player"
            allow="autoplay; encrypted-media; fullscreen"
            referrerPolicy="no-referrer"
            src={apple.embed}
          />
          <a target="_blank" rel="noreferrer" href={apple.url}>
            Open in Apple Music
          </a>
        </>
      ) : (
        <YouTube save={save} published={videos} />
      )}
    </>
  )
}
