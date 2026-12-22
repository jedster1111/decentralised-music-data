import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  a,
  aLast,
  did,
  exact,
  mb,
  recordingUri,
  sameTitle,
  windowlicker,
} from '../../../interop/fixtures'
import { pdsLibraryReader } from '../reader/pdsLibraryReader'
import { requestedScope } from '../session/oauth'
import { editTrack } from './editTrack'
import { collections, readSave } from './library'
import { repositoryWriter } from './LibraryWriter'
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

test('a trial URI cannot be prepared or inserted into a retry before publication', async () => {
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

test('a release edit or removal cannot overwrite, strip or delete a trial reference', async () => {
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

const song = collections.track.$parse(windowlicker.value)
const songDraft = () => prepareSave('track', did, recordingUri, song)

function saved({ uri, value }: { uri: string; value: unknown }, cid = 'first') {
  return {
    ...readSave('track', uri.split('/').at(-1)!, value),
    source: { uri, cid },
  }
}

test('the publisher cannot use the listener writer even with library scopes', () => {
  const publisher = recordingUri.split('/')[2]
  const account = { did: publisher, scope: requestedScope, fetch: vi.fn() }
  const writer = repositoryWriter(account, 'track')
  expect(writer.create).toBeUndefined()
  expect(writer.update).toBeUndefined()
  expect(writer.remove).toBeUndefined()
  expect(() => prepareSave('track', publisher, recordingUri, song)).toThrow('destination')
})

test('the selected recording and listener address must match the draft on a retry', async () => {
  const other = recordingUri.replace('3n5byzkyd4k2i', '3n5byzkyd4l2i')
  expect(() => prepareSave('track', did, other, song)).toThrow('selected item')
  const draft = songDraft()
  const create = vi.fn()
  for (const change of [{ id: other }, { uri: sameTitle.uri }, { value: conventional }]) {
    await expect(publishSave('track', { ...draft, ...change }, create, signal)).rejects.toThrow()
  }
  expect(create).not.toHaveBeenCalled()
  expect(pdsLibraryReader.loadCollection).not.toHaveBeenCalled()
})

test('a failed create can retry the same key and date beside a MusicBrainz save', async () => {
  const draft = songDraft()
  const other = saved(sameTitle)
  const before = { status: 'complete' as const, saves: [other] }
  const after = { ...before, saves: [saved(draft), other] }
  vi.mocked(pdsLibraryReader.loadCollection)
    .mockResolvedValueOnce(before)
    .mockResolvedValueOnce(before)
    .mockResolvedValueOnce(before)
    .mockResolvedValue(after)
  const create = vi.fn().mockRejectedValue(new Error('Response lost'))
  const publish = (item = draft) => publishSave('track', item, create, signal)
  expect(await publish()).toEqual({ outcome: 'uncertain' })
  expect(await publish()).toEqual({ outcome: 'verified', library: after })
  expect(await publish(songDraft())).toEqual({ outcome: 'existing', library: after })
  expect(create).toHaveBeenCalledTimes(2)
  for (const [item] of create.mock.calls) {
    expect(item).toEqual({ rkey: draft.rkey, value: draft.value })
    expect(item.value.catalogueIds).toEqual([recordingUri])
    expect(item.value.savedAt).toBeDefined()
  }
})

test('a second exact identifier also counts when checking for a duplicate', async () => {
  const both = { ...song, catalogueIds: [recordingUri, ...sameTitle.value.catalogueIds!] }
  const draft = prepareSave('track', did, recordingUri, both)
  const create = vi.fn()
  vi.mocked(pdsLibraryReader.loadCollection).mockResolvedValue({
    status: 'complete',
    saves: [saved(sameTitle)],
  })
  expect((await publishSave('track', draft, create, signal)).outcome).toBe('existing')
  expect(create).not.toHaveBeenCalled()
})

test('editing release context keeps the recording URI, and removal targets only this save', async () => {
  const draft = songDraft()
  const original = saved(draft)
  const { release, ...withoutRelease } = song
  expect(release).toBeDefined()
  const next = { ...withoutRelease, savedAt: draft.value.savedAt }
  const updated = saved({ ...draft, value: next }, 'second')
  const other = saved(sameTitle)
  const read = vi.mocked(pdsLibraryReader.loadCollection)
  read.mockResolvedValueOnce({ status: 'complete', saves: [original, other] })
  read.mockResolvedValue({ status: 'complete', saves: [updated, other] })
  const update = vi.fn().mockResolvedValue(undefined)
  expect((await editTrack(original, undefined, update, signal)).outcome).toBe('verified')
  expect(update).toHaveBeenCalledWith({ rkey: draft.rkey, cid: 'first', value: next }, signal)
  read.mockResolvedValueOnce({ status: 'complete', saves: [updated, other] })
  read.mockResolvedValue({ status: 'complete', saves: [other] })
  const remove = vi.fn().mockResolvedValue(undefined)
  expect((await removeSave('track', updated, remove, signal)).outcome).toBe('verified')
  expect(remove).toHaveBeenCalledWith({ rkey: draft.rkey, cid: 'second' }, signal)
})
