import { expect, test, vi } from 'vitest'
import { destination } from './tapProxy'

test('check every CONNECT including redirects and changed DNS answers', async () => {
  const resolve = vi.fn().mockResolvedValue(['8.8.8.8'])
  const authority = 'plc.directory:443'
  expect(await destination(authority, resolve)).toBe('8.8.8.8')
  for (const host of [
    'plc.directory:80',
    'plc.directory.example:443',
    'localhost:443',
    'host.docker.internal:443',
    'kubernetes.default:443',
    '169.254.169.254:443',
  ]) {
    expect(await destination(host, resolve)).toBeUndefined()
  }
  expect(resolve).toHaveBeenCalledTimes(1)
  for (const ip of [
    '::1',
    '::ffff:127.0.0.1',
    '0.0.0.0',
    '127.0.0.1',
    '10.0.0.1',
    '100.100.100.200',
    '169.254.169.254',
    '172.16.0.2',
    '192.168.65.1',
    '198.18.0.1',
    '224.1.1.1',
  ]) {
    resolve.mockResolvedValue(['8.8.8.8', ip])
    expect(await destination(authority, resolve)).toBeUndefined()
  }
})
