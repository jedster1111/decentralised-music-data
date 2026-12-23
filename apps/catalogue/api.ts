import { createServer } from 'node:http'
import type { DatabaseSync } from 'node:sqlite'
import { parseAtUriString } from '@atproto/syntax'
import { release } from '../../shared/generated/uk/co/jedthompson/music/catalogue'
import { isPublisherDid } from './events'
import { checkIndex, findArtists, openArtist, openRelease, QueryLimit } from './queries'
import { type Feed, feedStatus } from './tap'

export const targetBytes = 8192

function releasePublisher(uri: string) {
  const parsed = parseAtUriString(uri, { type: 'public' })
  if (!parsed.success) return
  const { authority, collection, rkey, hash } = parsed.value
  if (collection !== release.$type || hash !== undefined || !isPublisherDid(authority)) return
  if (release.main.keySchema.matches(rkey)) return authority
}

function failure(status: number, error: string) {
  return { status, body: { error } }
}

function parameter(params: URLSearchParams, key: string) {
  return params.size === 1 ? (params.get(key) ?? '') : ''
}

function lookup(db: DatabaseSync, { pathname, searchParams }: URL) {
  switch (pathname) {
    case '/artists': {
      const query = parameter(searchParams, 'q').trim()
      if (!query) return failure(400, 'Expected an artist name')
      return { status: 200, body: { artists: findArtists(db, query) } }
    }
    case '/artist': {
      const did = parameter(searchParams, 'did')
      if (!isPublisherDid(did)) return failure(400, 'Invalid publisher DID')
      const body = openArtist(db, did)
      return body ? { status: 200, body } : failure(404, 'Artist not found')
    }
    case '/release': {
      const uri = parameter(searchParams, 'uri')
      const did = releasePublisher(uri)
      if (!did) return failure(400, 'Invalid release URI')
      const body = openRelease(db, uri, did)
      return body ? { status: 200, body } : failure(404, 'Release not found')
    }
    default:
      return failure(404, 'Unknown route')
  }
}

export function catalogueRequest(
  db: DatabaseSync,
  method: string,
  path: string,
  feed: Feed = feedStatus('serve'),
) {
  if (method !== 'GET') return failure(405, 'Expected GET')
  if (!path.startsWith('/')) return failure(400, 'Invalid path')
  if (Buffer.byteLength(path) > targetBytes) return failure(414, 'Request target too long')
  const url = new URL('http://127.0.0.1' + path)
  try {
    if (path === '/health') return { status: 200, body: { alive: true } }
    if (path === '/ready') {
      checkIndex(db)
      return { status: 200, body: { readable: true } }
    }
    if (path === '/feed')
      return { status: ['connected', 'snapshot'].includes(feed.state) ? 200 : 503, body: feed }
    return lookup(db, url)
  } catch (error) {
    if (error instanceof QueryLimit) return failure(422, 'Catalogue query exceeds limits')
    console.error('Catalogue index unavailable')
    return failure(503, 'Catalogue index unavailable')
  }
}

export function catalogueServer(db: DatabaseSync, playerOrigin: string, feed: Feed) {
  return createServer((request, response) => {
    const { status, body } =
      request.headers['transfer-encoding'] || Number(request.headers['content-length']) > 0
        ? failure(400, 'Unexpected request body')
        : catalogueRequest(db, request.method ?? '', request.url ?? '', feed)
    if (status === 405) response.setHeader('Allow', 'GET')
    if (request.headers.origin === playerOrigin)
      response.setHeader('Access-Control-Allow-Origin', playerOrigin)
    response.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      Vary: 'Origin',
      'Cache-Control': 'no-store',
    })
    response.end(JSON.stringify(body))
  })
}
