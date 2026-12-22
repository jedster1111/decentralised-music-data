import { useEffect, useState, type SubmitEvent } from 'react'
import { discover } from './discovery'
import { Embed } from './Embed'
import { credits, isRecordingUri, recordingId, type Save, type Track } from './records'
import { preference, remember, searchUrl, videoId } from './videos'

function useDiscovery(id?: string) {
  const [result, setResult] = useState<{ videos?: string[]; error?: string }>({})
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (!id) return
    let active = true
    discover(id)
      .then((videos) => {
        if (active) setResult({ videos })
      })
      .catch((reason) => {
        if (!active) return
        const error =
          reason instanceof Error && reason.message.includes('MusicBrainz')
            ? reason.message
            : 'Couldn’t reach MusicBrainz.'
        setResult({ error })
      })
    return () => {
      active = false
    }
  }, [id, attempt])
  return {
    ...result,
    retry: () => {
      setResult({})
      retry(attempt + 1)
    },
  }
}

function Paste({ onSelect }: { onSelect: (id: string) => void }) {
  const [invalid, setInvalid] = useState(false)
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = event.currentTarget
    const id = videoId(String(new FormData(input).get('link')))
    setInvalid(!id)
    if (id) {
      onSelect(id)
      input.reset()
    }
  }
  return (
    <form onSubmit={submit}>
      <div className="field">
        <input
          name="link"
          aria-label="YouTube video link"
          type="text"
          inputMode="url"
          required
          placeholder="Paste a YouTube link"
          onChange={() => setInvalid(false)}
        />
        <button>Use link</button>
      </div>
      {invalid && <p role="alert">Enter a full HTTPS video link from YouTube or youtu.be.</p>}
    </form>
  )
}

function Choice({ id, source }: { id: string; source: string }) {
  return (
    <>
      <Embed key={id} id={id} />
      <div className="line">
        <span>{source}</span>
        <a href={'https://www.youtube.com/watch?v=' + id} target="_blank" rel="noreferrer">
          YouTube ↗
        </a>
      </div>
    </>
  )
}

function MatchStatus({
  id,
  error,
  videos,
  retry,
}: ReturnType<typeof useDiscovery> & { id?: string }) {
  if (!id) return 'This save has no MusicBrainz recording ID.'
  if (error)
    return (
      <>
        {error}{' '}
        <button className="link" onClick={retry}>
          Retry lookup
        </button>
      </>
    )
  return videos
    ? 'No YouTube streaming links matched this MusicBrainz recording.'
    : 'Checking MusicBrainz…'
}

function useSelection({ uri, value }: Save<Track>) {
  const [local, setLocal] = useState(() => preference(uri))
  const [manual, setManual] = useState<string>()
  const [alternative, setAlternative] = useState<string>()
  const id = recordingId(value)
  const discovery = useDiscovery(local.id ? undefined : id)
  const video = manual ?? local.id ?? alternative ?? discovery.videos?.[0]
  const origin = manual
    ? 'Pasted link'
    : local.id
      ? 'Preferred in this browser'
      : 'MusicBrainz recording'
  function changePreference(next: string | null) {
    try {
      remember(uri, next)
      setLocal({ id: next })
      setManual(undefined)
      setAlternative(undefined)
      if (next === null) discovery.retry()
    } catch {
      setLocal({ ...local, error: 'Couldn’t update this browser’s preference.' })
    }
  }
  function chooseMatch(match: string) {
    setManual(undefined)
    setAlternative(match)
  }
  return { id, discovery, video, origin, local, manual, setManual, chooseMatch, changePreference }
}

function Actions({
  video,
  local,
  manual,
  setManual,
  changePreference,
}: ReturnType<typeof useSelection>) {
  if (!video) return null
  return (
    <div className="buttons">
      {video !== local.id && (
        <button onClick={() => changePreference(video)}>
          {local.id ? 'Replace preferred video' : 'Prefer this video'}
        </button>
      )}
      {local.id && (
        <button className="link" onClick={() => changePreference(null)}>
          Clear preference
        </button>
      )}
      {manual && (
        <button className="link" onClick={() => setManual(undefined)}>
          Cancel link
        </button>
      )}
    </div>
  )
}

export function Player({ save }: { save: Save<Track> }) {
  const { value } = save
  const recordings = new Set(value.catalogueIds?.filter(isRecordingUri))
  const selection = useSelection(save)
  const { id, discovery, video, origin, local, setManual, chooseMatch } = selection
  const videos = discovery.videos ?? []
  return (
    <section aria-label="Track player" className="player">
      <h2>{value.title}</h2>
      <p className="byline">
        {credits(value.artistCredits)}
        {value.version && ' · ' + value.version}
        {value.release && ' · ' + value.release.title}
      </p>
      {video ? (
        <Choice id={video} source={origin} />
      ) : (
        <div className="empty message" role="status">
          <MatchStatus id={id} {...discovery} />
        </div>
      )}
      {!local.id && videos.length > 1 && (
        <div className="choices">
          {videos.map((match, i) => (
            <button key={match} aria-pressed={video === match} onClick={() => chooseMatch(match)}>
              Match {i + 1}
            </button>
          ))}
        </div>
      )}
      <Actions {...selection} />
      {local.error && <p role="alert">{local.error}</p>}
      <div className="line">
        <strong>Choose a video</strong>
        <a href={searchUrl(value)} target="_blank" rel="noreferrer">
          Search YouTube ↗
        </a>
      </div>
      <Paste onSelect={setManual} />
      <small>Preferences apply only to this save in this browser.</small>
      {recordings.size > 0 && (
        <div className="references">
          <small>Listener save</small>
          <code>{save.uri}</code>
          <small>Recording AT URI</small>
          {[...recordings].map((uri) => (
            <code key={uri}>{uri}</code>
          ))}
        </div>
      )}
    </section>
  )
}
