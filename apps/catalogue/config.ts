import { isIP } from 'node:net'

const usage = 'Usage: catalogue start|discover|serve|list|get <database> [record URI for get]'

function origin(value: string, field: string) {
  const url = URL.parse(value)
  if (
    !url ||
    !['http:', 'https:'].includes(url.protocol) ||
    url.origin !== value ||
    (!isIP(url.hostname.replace(/^\[|\]$/g, '')) && !/^[a-z0-9.-]+$/.test(url.hostname))
  ) {
    throw new Error('Invalid ' + field)
  }
  return url.origin
}

function parseCommand(command: string) {
  if (
    command !== 'start' &&
    command !== 'discover' &&
    command !== 'serve' &&
    command !== 'list' &&
    command !== 'get'
  )
    throw new Error(usage)
  return command
}

function argumentsFor(args: string[]) {
  const command = parseCommand(args[0])
  const [, file, uri] = args
  if (
    !file?.trim() ||
    file === ':memory:' ||
    file.startsWith('file:') ||
    args.length !== (command === 'get' ? 3 : 2) ||
    uri === ''
  )
    throw new Error(usage)
  return { command, file, uri } as const
}

export function configuration(args: string[], env: NodeJS.ProcessEnv) {
  const host = env.CATALOGUE_HOST ?? '127.0.0.1'
  if (!['127.0.0.1', '0.0.0.0'].includes(host)) throw new Error('Invalid CATALOGUE_HOST')
  const port = env.CATALOGUE_PORT ?? '8787'
  if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535)
    throw new Error('Invalid CATALOGUE_PORT')

  return {
    ...argumentsFor(args),
    host,
    port: Number(port),
    tapUrl: origin(env.CATALOGUE_TAP_URL ?? 'http://127.0.0.1:2480', 'CATALOGUE_TAP_URL'),
    playerOrigin: origin(
      env.CATALOGUE_PLAYER_ORIGIN ?? 'http://127.0.0.1:5174',
      'CATALOGUE_PLAYER_ORIGIN',
    ),
  } as const
}
