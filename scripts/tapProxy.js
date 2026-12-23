// For the short local discovery demo only. Tap has no route to the internet.
import { resolve4 } from 'node:dns/promises'
import { createServer } from 'node:http'
import { BlockList, connect, isIPv4 } from 'node:net'

const allowed = new Set([
  'relay1.us-east.bsky.network:443',
  'plc.directory:443',
  'thetidetables.bsky.social:443',
  'pds-e09a0bfc.us-east.host.bsky.network:443',
])

const special = new BlockList()
for (const range of [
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
]) {
  const [address, prefix] = range.split('/')
  special.addSubnet(address, Number(prefix))
}

export async function destination(authority, resolve = resolve4) {
  if (!allowed.has(authority)) return
  const addresses = await resolve(authority.split(':')[0])
  // Dial the checked numeric address. Never resolve again between check and use.
  if (addresses.every((ip) => isIPv4(ip) && !special.check(ip))) return addresses[0]
}

async function tunnel(request, client, head) {
  client.on('error', () => client.destroy())
  const host = await destination(request.url).catch(() => undefined)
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

if (import.meta.main) {
  const server = createServer((_, res) => res.writeHead(403).end())
  server.on('connect', tunnel).listen(3128, '0.0.0.0')
}
