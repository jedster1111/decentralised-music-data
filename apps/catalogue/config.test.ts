import { expect, it } from 'vitest'
import { configuration } from './config'

it('defaults to the local setup and accepts explicit container configuration', () => {
  const args = ['discover', '/data/catalogue.sqlite']
  expect(configuration(args, {})).toMatchObject({
    host: '127.0.0.1',
    port: 8787,
    tapUrl: 'http://127.0.0.1:2480',
    playerOrigin: 'http://127.0.0.1:5174',
  })
  expect(
    configuration(args, {
      CATALOGUE_HOST: '0.0.0.0',
      CATALOGUE_PORT: '65535',
      CATALOGUE_TAP_URL: 'http://tap:2480',
      CATALOGUE_PLAYER_ORIGIN: 'https://player.example',
    }),
  ).toMatchObject({
    host: '0.0.0.0',
    port: 65535,
    tapUrl: 'http://tap:2480',
    playerOrigin: 'https://player.example',
  })
  expect(configuration(args, { CATALOGUE_PORT: '1' }).port).toBe(1)
})

it('rejects invalid settings without printing their values', () => {
  for (const args of [
    ['start'],
    ['serve', ''],
    ['get', 'file'],
    ['start', ':memory:'],
    ['oops', 'file'],
    ['list', 'file', 'extra'],
  ])
    expect(() => configuration(args, {})).toThrow(/Usage/)
  for (const [field, values] of Object.entries({
    CATALOGUE_HOST: ['localhost', '', '1.2.3.4'],
    CATALOGUE_PORT: ['0', '-1', '65536', '1.1', '1e3', ''],
    CATALOGUE_TAP_URL: ['https://token@tap', 'ws://tap', 'http://tap/path', ''],
    CATALOGUE_PLAYER_ORIGIN: [
      '*',
      'https://*.example',
      'https://example.com/',
      'https://example.com?token',
      'null',
    ],
  })) {
    for (const value of values) {
      expect(() => configuration(['start', 'index'], { [field]: value })).toThrow(
        new Error('Invalid ' + field),
      )
    }
  }
})
