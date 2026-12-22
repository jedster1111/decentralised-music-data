import { isDeepStrictEqual } from 'node:util'
import { TID } from '@atproto/common-web'
import { isValidTid } from '@atproto/syntax'
import { loadExamples } from '../apps/player/library/examples'
import { resolveIdentity } from '../shared/identity'
import { loadRepository } from '../apps/player/reader/repository'
import { testAccount } from '../apps/player/session/testAccount'

export const target = {
  ...testAccount,
  pds: 'https://scalycap.us-west.host.bsky.network',
}

export function plan(keys = {}) {
  const examples = loadExamples()
  if (examples.length !== 4) throw new Error('Expected four test saves.')
  const writes = examples.map(({ key, value }) => ({
    $type: 'com.atproto.repo.applyWrites#create',
    collection: value.$type,
    rkey: keys[key] ?? TID.nextStr(),
    value,
  }))
  if (writes.some((w) => !isValidTid(w.rkey)) || new Set(writes.map((w) => w.rkey)).size !== 4) {
    throw new Error('Invalid seed keys.')
  }
  return {
    keys: Object.fromEntries(examples.map(({ key }, i) => [key, writes[i].rkey])),
    writes,
  }
}

async function post(method, body, token) {
  const response = await fetch(target.pds + '/xrpc/com.atproto.' + method, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: 'Bearer ' + token }),
    },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error(method + ' failed (HTTP ' + response.status + ').')
  return response.json()
}

async function inspect(writes, signal) {
  const { saves, warnings } = await loadRepository(target, signal)
  if (warnings.length) throw new Error('Unreadable records in the test collections.')
  if (!saves.length) return []
  if (
    saves.length !== writes.length ||
    !writes.every(({ collection, rkey, value }) =>
      saves.some(
        (save) => save.key === collection + '/' + rkey && isDeepStrictEqual(save.value, value),
      ),
    )
  ) {
    throw new Error(
      'Unexpected saves in the test collections. Inspect the library before retrying.',
    )
  }
  return saves.map((save) => save.source)
}

export async function verifyTarget() {
  const { handle, did, pds } = target
  const signal = new AbortController().signal
  const identity = await resolveIdentity(handle, signal)
  if (identity.did !== did || identity.pds !== pds) throw new Error('Test account or PDS changed.')
  return signal
}

export async function applyBatch(writes, password, swapCommit) {
  const { handle, did } = target
  const session = await post('server.createSession', {
    identifier: handle,
    password: await password(),
  })
  if (session.did !== did || session.handle !== handle || !session.accessJwt) {
    throw new Error('Session does not match the test account.')
  }
  await post('repo.applyWrites', { repo: did, writes, swapCommit }, session.accessJwt)
}

export async function publish(writes, password) {
  const signal = await verifyTarget()
  const existing = await inspect(writes, signal)
  if (existing.length) return existing

  await applyBatch(writes, password)
  const verified = await inspect(writes, signal)
  if (!verified.length)
    throw new Error('Could not verify the new saves. Keep the seed keys for retry.')
  return verified
}
