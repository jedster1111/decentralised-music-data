import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { a, aLast, did, exact, mb } from '../../interop/fixtures'
import { pdsLibraryReader } from '../reader/pdsLibraryReader'
import { editTrack } from './editTrack'
import { collections } from './library'
import { prepareSave, publishSave } from './publishSave'
import { removeSave } from './removeSave'

const { uri, cid, value } = aLast.kept[0]
const mixed = collections.track.$parse(value)
const conventional = { ...mixed, catalogueIds: [mb] }
const save = { key: uri.slice(('at://' + did + '/').length), value: mixed, source: { uri, cid } }
const { signal } = new AbortController()

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
  vi.spyOn(pdsLibraryReader, 'loadCollection').mockResolvedValue({
    status: 'complete',
    saves: [save],
  })
})

afterEach(() => {
  expect(fetch).not.toHaveBeenCalled()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('a recording URI cannot be prepared or inserted into a retry before publication', async () => {
  expect(() => prepareSave('track', did, exact, mixed)).toThrow('read-only')
  const draft = prepareSave('track', did, exact, conventional)
  const retry = { ...draft, value: { ...draft.value, catalogueIds: mixed.catalogueIds } }
  vi.mocked(pdsLibraryReader.loadCollection).mockResolvedValue({ status: 'complete', saves: [] })
  const create = vi.fn()
  await expect(publishSave('track', retry, create, signal)).rejects.toThrow('read-only')
  expect(create).not.toHaveBeenCalled()
})

test('an existing mixed save prevents a duplicate conventional write', async () => {
  const draft = prepareSave('track', did, exact, conventional)
  const create = vi.fn()
  const result = await publishSave('track', draft, create, signal)
  expect(result.outcome).toBe('existing')
  expect(create).not.toHaveBeenCalled()
})

test('a release edit or removal cannot overwrite, strip or delete the reference', async () => {
  const write = vi.fn()
  await expect(editTrack(save, undefined, write, signal)).rejects.toThrow('read-only')
  await expect(removeSave('track', save, write, signal)).rejects.toThrow('read-only')
  expect(write).not.toHaveBeenCalled()
  expect(save.value.catalogueIds).toEqual([mb, a])
})

test('an editor missing the recording URI conflicts even with the right CID', async () => {
  const write = vi.fn()
  const stripped = { ...save, value: conventional }
  const result = await editTrack(stripped, undefined, write, signal)
  expect(result.outcome).toBe('conflict')
  expect(write).not.toHaveBeenCalled()
})
