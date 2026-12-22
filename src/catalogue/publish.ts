import { lexEquals } from '@atproto/lex'
import song from '../../examples/catalogue/recording/3n5byzkyd4k2i.json'
import single from '../../examples/catalogue/release/3n5byzkyd4l2i.json'
import { recording, release } from '../generated/uk/co/jedthompson/music/catalogue'
import type { Account } from '../session/useSession'
import { publisher, readSingle, releaseKey } from './artist'

const grants = [recording.$type, release.$type].map((type) => 'repo:' + type + '?action=create')
export const artistScope = ['atproto', ...grants].join(' ')

export function canPublish(account: Account) {
  return (
    account.did === publisher.did &&
    grants.every((grant) => account.scope?.split(' ').includes(grant))
  )
}

export async function publishSingle(account: Account) {
  if (!canPublish(account))
    throw new Error('Expected the test publisher with creation permissions.')
  const writes = [
    { collection: recording.$type, rkey: '3n5byzkyd4k2i', value: recording.$parse(song) },
    { collection: release.$type, rkey: releaseKey, value: release.$parse(single) },
  ].map((write) => ({ $type: 'com.atproto.repo.applyWrites#create', ...write }))
  // One batch keeps the recording and release together. A retry uses the same addresses.
  const response = await account
    .fetch('/xrpc/com.atproto.repo.applyWrites', {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repo: publisher.did, writes }),
      signal: AbortSignal.timeout(15000),
    })
    .catch(() => undefined)
  const result = await readSingle(AbortSignal.timeout(20000)).catch(() => undefined)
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
