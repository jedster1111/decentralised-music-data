import { lexEquals } from '@atproto/lex'
import song from '../../examples/catalogue/recording/3n5byzkyd4k2i.json'
import single from '../../examples/catalogue/release/3n5byzkyd4l2i.json'
import pier from '../../examples/catalogue/recording/3n5c54naqvk2l.json'
import pierSingle from '../../examples/catalogue/release/3n5c54naqvl2l.json'
import {
  profile,
  recording,
  release,
} from '../../shared/generated/uk/co/jedthompson/music/catalogue'
import type { Account } from '../../shared/useSession'
import {
  loadProfile,
  northPierKey,
  publisher,
  readSingle,
  releaseKey,
  singleRecordingKey,
  type Profile,
} from '../../shared/catalogue'

const grants = [recording.$type, release.$type].map((type) => 'repo:' + type + '?action=create')
const createProfile = 'repo:' + profile.$type + '?action=create'
const updateProfile = 'repo:' + profile.$type + '?action=update'
export const artistScope = ['atproto', ...grants, createProfile, updateProfile].join(' ')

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
    throw new Error('Profile differs. Reload to see the current name.')
  return result
}

export async function publishSingle(
  account: Account,
  key: typeof releaseKey | typeof northPierKey = releaseKey,
) {
  if (!canPublish(account))
    throw new Error('Expected the test publisher with creation permissions.')
  const [selected, track] = key === northPierKey ? [pierSingle, pier] : [single, song]
  const recordingKey = singleRecordingKey(selected.tracks)
  const writes = [
    {
      collection: recording.$type,
      rkey: recordingKey,
      value: recording.$parse(track),
    },
    { collection: release.$type, rkey: key, value: release.$parse(selected) },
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
    throw new Error('The public records differ from the test release.')
  return result
}
