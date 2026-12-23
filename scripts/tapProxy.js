// Trial proxy for an isolated Tap. The local demo has a fixed set of origins.
import { resolve4 } from 'node:dns/promises'
import { createServer } from 'node:http'
import { BlockList, connect, isIPv4 } from 'node:net'

const allowed = new Set([
  'relay1.us-east.bsky.network:443',
  'plc.directory:443',
  'thetidetables.bsky.social:443',
  'pds-e09a0bfc.us-east.host.bsky.network:443',
])

export const specialRanges = [
  '0.0.0.0/8',
  '10.0.0.0/8',
  '100.64.0.0/10',
  '127.0.0.0/8',
  '169.254.0.0/16',
  '172.16.0.0/12',
  '192.0.0.0/24',
  '192.0.2.0/24',
  '192.88.99.0/24',
  '192.168.0.0/16',
  '198.18.0.0/15',
  '198.51.100.0/24',
  '203.0.113.0/24',
  '224.0.0.0/3',
]

const special = new BlockList()
for (const range of specialRanges) {
  const [address, prefix] = range.split('/')
  special.addSubnet(address, Number(prefix))
}

export function publicIPv4(ip) {
  return isIPv4(ip) && !special.check(ip)
}

export async function destination(authority, resolve = resolve4) {
  if (!allowed.has(authority)) return
  return publicAddress(authority.split(':')[0], [], resolve)
}

// Cluster discovery follows public PDS and identity hosts beyond the local list.
export async function publicDestination(authority, excluded, resolve = resolve4) {
  if (!authority.endsWith(':443')) return
  const host = authority.slice(0, -4).toLowerCase()
  const labels = host.split('.')
  if (host.length > 253 || labels.length < 2 || !/^[a-z]/.test(labels.at(-1))) return
  if (!labels.every((label) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return
  if (['localhost', 'internal', 'local', 'svc', 'arpa'].includes(labels.at(-1))) return
  return publicAddress(host, excluded, resolve)
}

async function publicAddress(host, excluded, resolve) {
  const addresses = await resolve(host)
  // Dial the checked numeric address. Never resolve again between check and use.
  if (addresses.every((ip) => publicIPv4(ip) && !excluded.includes(ip))) return addresses[0]
}

async function tunnel(request, client, head, lookup) {
  client.on('error', () => client.destroy())
  const host = await lookup(request.url).catch(() => undefined)
  if (!host) return client.end('HTTP/1.1 403 Forbidden\r\n\r\n')
  if (client.destroyed) return
  const remote = connect({ host, port: 443 }, () => {
    client.write('HTTP/1.1 200 Connection Established\r\n\r\n')
    remote.write(head)
    client.pipe(remote).pipe(client)
  })
  remote.setTimeout(30000, () => remote.destroy())
  remote.on('error', () => client.destroy())
  client.on('close', () => remote.destroy())
  remote.on('close', () => client.destroy())
}

export function createProxy(lookup = destination) {
  const server = createServer((_, res) => res.writeHead(403).end())
  return server.on('connect', (request, client, head) => tunnel(request, client, head, lookup))
}

if (import.meta.main) createProxy().listen(3128, '0.0.0.0')
