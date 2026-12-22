import { useState, type SubmitEvent } from 'react'
import type { Recording } from '../../shared/catalogue'
import type { Editor } from './App'
import { prepareSingle, publishSingle, updateRecording, type Draft } from './publish'

export function TrackForm({ editor, current }: { editor: Editor; current?: Recording }) {
  const [retry, setRetry] = useState<Draft>()
  const { locked, publish } = editor

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const track = { title: String(fields.get('title')), links: String(fields.get('links')) }
    void publish(async (account) => {
      if (current) {
        await updateRecording(account, current, track)
        return 'Public recording verified. Its address and release are unchanged.'
      }
      const draft = retry ?? prepareSingle(track, String(fields.get('release')))
      setRetry(draft)
      await publishSingle(account, draft)
      setRetry(undefined)
      form.reset()
      return (
        draft.song.title +
        ' and its single are public. Refresh the artist catalogue in Player to find it.'
      )
    })
  }
  return (
    <form className="track-form" onSubmit={submit}>
      <label>
        Track title
        <input
          required
          name="title"
          disabled={locked || !!retry}
          defaultValue={current?.song.title}
        />
      </label>
      {!current && (
        <label>
          Release title
          <input name="release" disabled={locked || !!retry} placeholder="Same as track title" />
        </label>
      )}
      <label>
        Streaming links
        <textarea
          name="links"
          rows={2}
          disabled={locked || !!retry}
          defaultValue={current?.song.sources.map((source) => source.url).join('\n')}
          placeholder="https://music.apple.com/gb/song/…"
        />
      </label>
      <small>
        One Apple Music song or YouTube video URL per line. Leave blank to list no sources.
        {current &&
          ' Changes apply to this recording across releases. Release titles stay the same.'}
      </small>
      <div className="actions">
        <button disabled={locked}>
          {current ? 'Update recording' : retry ? 'Retry publication' : 'Publish single'}
        </button>
        {retry && !locked && (
          <button type="button" onClick={() => setRetry(undefined)}>
            Discard retry
          </button>
        )}
      </div>
    </form>
  )
}
