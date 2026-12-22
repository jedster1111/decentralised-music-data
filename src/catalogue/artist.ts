import { recording, release } from '../generated/uk/co/jedthompson/music/catalogue'
import { getJson } from '../http'
import { isCatalogueRecordingUri } from '../library/catalogue'
import { collections, validateCredit } from '../library/library'
import { resolveIdentity } from '../reader/identity'

export const publisher = {
  handle: 'thetidetables.bsky.social',
  did: 'did:plc:ghxhnq7kuk2yazw23k3tnoau',
}
export const releaseKey = '3n5byzkyd4l2i'

async function readRecord(pds: string, collection: string, rkey: string, signal: AbortSignal) {
  const url = new URL('/xrpc/com.atproto.repo.getRecord', pds)
  url.search = new URLSearchParams({ repo: publisher.did, collection, rkey }).toString()
  const record = await getJson(url, 'Couldn’t load ' + collection, signal)
  const uri = 'at://' + publisher.did + '/' + collection + '/' + rkey
  if (record.uri !== uri || !record.cid) throw new Error('Unexpected catalogue record')
  return record.value
}

export async function readSingle(signal: AbortSignal) {
  const { pds } = await resolveIdentity(publisher.did, signal)
  const single = release.$parse(await readRecord(pds, release.$type, releaseKey, signal))
  const [uri] = single.tracks
  if (
    single.tracks.length !== 1 ||
    !isCatalogueRecordingUri(uri) ||
    !uri.startsWith('at://' + publisher.did + '/')
  )
    throw new Error('Expected one recording by the test publisher')
  const key = uri.slice(uri.lastIndexOf('/') + 1)
  const song = recording.$parse(await readRecord(pds, recording.$type, key, signal))
  if (!song.title.trim() || !single.title.trim()) throw new Error('Missing title')
  single.artistCredits.forEach(validateCredit)
  song.artistCredits.forEach(validateCredit)
  return { single, uri, song }
}

export function trackFromSingle({ single, uri, song }: Awaited<ReturnType<typeof readSingle>>) {
  // Copy display details only. The publisher controls the sources.
  const value = collections.track.$build({
    title: song.title,
    artistCredits: song.artistCredits.map(({ name, joinPhrase, catalogueIds }) => ({
      name,
      ...(joinPhrase !== undefined && { joinPhrase }),
      ...(catalogueIds && { catalogueIds }),
    })),
    catalogueIds: [uri],
    release: { title: single.title },
  })
  return { id: uri, value }
}
