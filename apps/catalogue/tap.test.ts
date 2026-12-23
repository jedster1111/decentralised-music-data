import { Tap, TapChannel } from '@atproto/tap'
import { expect, it, vi } from 'vitest'
import { song } from './fixtures'
import { consumeTap } from './tap'

it('starts the Tap channel without registering a DID in discovery mode', async () => {
  using register = vi.spyOn(Tap.prototype, 'addRepos').mockResolvedValue()
  using start = vi.spyOn(TapChannel.prototype, 'start').mockResolvedValue()
  await consumeTap('discover', vi.fn())
  expect(start).toHaveBeenCalledOnce()
  expect(register).not.toHaveBeenCalled()
  await consumeTap('start', vi.fn())
  expect(register).toHaveBeenCalledWith([song.did])
  expect(start).toHaveBeenCalledTimes(2)
})
