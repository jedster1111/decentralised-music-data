import { TID } from '@atproto/common-web'
import { appleSong, videoId } from '../../shared/providers'
import { lexEquals } from '@atproto/lex'
import {
  profile,
  recording,
  release,
} from '../../shared/generated/uk/co/jedthompson/music/catalogue'
import type { Account } from '../../shared/useSession'
import {
  loadProfile,
  publisher,
  readSingle,
  isPublisherRecording,
  loadRecording,
  recordingPrefix,
  type Recording,
  singleRecordingKey,
  type Profile,
} from '../../shared/catalogue'

const grants = [recording.$type, release.$type].map((type) => 'repo:' + type + '?action=create')
const createProfile = 'repo:' + profile.$type + '?action=create'
const updateProfile = 'repo:' + profile.$type + '?action=update'
const editRecording = 'repo:' + recording.$type + '?action=update'
export function canEditRecording(account: Account) {
  return account.did === publisher.did && account.scope?.split(' ').includes(editRecording)
}
export const artistScope = ['atproto', ...grants, createProfile, updateProfile, editRecording].join(
  ' ',
)

export function canPublish(account: Account) {
  return (
    account.did === publisher.did &&
    grants.every((grant) => account.scope?.split(' ').includes(grant))
  )
}

export function canPublishProfile(account: Account, current?: Profile) {
  const permission = current ? updateProfile : createProfile
  return account.did === publisher.did && account.scope?.split(' ').includes(permission)
}

async function write(account: Account, method: 'putRecord' | 'applyWrites', data: object) {
  return account
    .fetch(`/xrpc/com.atproto.repo.${method}`, {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repo: publisher.did, ...data }),
      signal: AbortSignal.timeout(15000),
    })
    .catch(() => undefined)
}

export async function publishProfile(account: Account, name: string, current?: Profile) {
  if (!canPublishProfile(account, current)) throw new Error('Missing publisher profile permission.')
  if (!name.trim()) throw new Error('Enter an artist name.')
  const record = profile.$parse({ ...current?.value, $type: profile.$type, name: name.trim() })
  await write(account, 'putRecord', {
    collection: profile.$type,
    rkey: 'self',
    swapRecord: current?.cid ?? null,
    record,
  })
  const result = await loadProfile(AbortSignal.timeout(20000))
  if (!lexEquals(result.value, record))
    throw new Error('Profile differs. Refresh to see the current name.')
  return result
}

export type TrackFields = { title: string; links: string }

function recordingValue({ title, links }: TrackFields, current?: recording.Main) {
  if (!title.trim()) throw new Error('Enter a track title.')
  const urls = new Set(
    links
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
  )
  const sources = [...urls].map((url) => {
    const existing = current?.sources.find((source) => source.url === url)
    if (existing) return existing
    if (!appleSong(url) && !videoId(url))
      throw new Error('Use a direct Apple Music song or YouTube video link, one per line.')
    return { url }
  })
  return recording.$parse({ ...current, $type: recording.$type, title: title.trim(), sources })
}

export async function updateRecording(account: Account, current: Recording, fields: TrackFields) {
  if (!canEditRecording(account)) throw new Error('Missing publisher recording permission.')
  if (!isPublisherRecording(current.uri) || !current.cid)
    throw new Error('Invalid recording address or version.')
  const record = recordingValue(fields, current.song)
  await write(account, 'putRecord', {
    collection: recording.$type,
    rkey: current.uri.slice(recordingPrefix.length),
    swapRecord: current.cid,
    record,
  })
  const result = await loadRecording(current.uri, AbortSignal.timeout(20000))
  if (!lexEquals(result.song, record))
    throw new Error('The public recording differs. Refresh to see the current version.')
  return result
}

export function prepareSingle(fields: TrackFields, releaseTitle: string) {
  const song = recordingValue(fields)
  const single = release.$parse({
    $type: release.$type,
    title: releaseTitle.trim() || song.title,
    tracks: [recordingPrefix + TID.nextStr()],
  })
  return { key: TID.nextStr(), song, single }
}

export type Draft = ReturnType<typeof prepareSingle>

export async function publishSingle(account: Account, draft: Draft) {
  if (!canPublish(account))
    throw new Error('Expected the test publisher with creation permissions.')
  const key = release.main.keySchema.parse(draft.key)
  const recordingKey = singleRecordingKey(draft.single.tracks)
  const writes = [
    {
      collection: recording.$type,
      rkey: recordingKey,
      value: recording.$parse(draft.song),
    },
    { collection: release.$type, rkey: key, value: release.$parse(draft.single) },
  ].map((write) => ({ $type: 'com.atproto.repo.applyWrites#create', ...write }))
  // One batch keeps the recording and release together. A retry uses the same addresses.
  const response = await write(account, 'applyWrites', { writes })
  const result = await readSingle(AbortSignal.timeout(20000), key).catch(() => undefined)
  if (!result)
    throw new Error(
      'Couldn’t verify publication. ' +
        (response ? 'HTTP ' + response.status : 'No response.') +
        ' Retry with the same addresses.',
    )
  if (!lexEquals(result.song, writes[0].value) || !lexEquals(result.single, writes[1].value))
    throw new Error('The public records differ from the submitted single.')
  return result
}
