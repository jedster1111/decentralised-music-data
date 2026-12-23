import { createServer } from 'node:http'
import type { DatabaseSync } from 'node:sqlite'
import { isValidDid, parseAtUriString } from '@atproto/syntax'
import { release } from '../../shared/generated/uk/co/jedthompson/music/catalogue'
import { findArtists, openArtist, openRelease } from './queries'

function isPublisherDid(value: string) {
  return isValidDid(value) && !/%(?![0-9a-f]{2})/i.test(value)
}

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

export function catalogueRequest(db: DatabaseSync, method: string, path: string) {
  if (method !== 'GET') return failure(405, 'Expected GET')
  if (!path.startsWith('/')) return failure(400, 'Invalid path')
  const url = new URL('http://127.0.0.1' + path)
  try {
    return lookup(db, url)
  } catch (error) {
    console.error(error)
    return failure(503, 'Catalogue index unavailable')
  }
}

export function catalogueServer(db: DatabaseSync) {
  return createServer((request, response) => {
    const { status, body } = catalogueRequest(db, request.method ?? '', request.url ?? '')
    if (status === 405) response.setHeader('Allow', 'GET')
    response.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': 'http://127.0.0.1:5174',
      'Cache-Control': 'no-store',
    })
    response.end(JSON.stringify(body))
  })
}
