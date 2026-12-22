import type { LibraryReader } from '../library/LibraryReader'
import { resolveIdentity } from '../../../shared/identity'
import { loadRepository } from './repository'

export const pdsLibraryReader: LibraryReader = {
  async loadLibrary(input, signal) {
    const identity = await resolveIdentity(input, signal)
    signal.throwIfAborted()
    const result = await loadRepository(identity, signal, undefined, 'browse')
    return { ...result, identity }
  },

  async loadCollection(did, kind, signal) {
    const identity = await resolveIdentity(did, signal)
    signal.throwIfAborted()
    const { saves, warnings } = await loadRepository(identity, signal, kind)
    signal.throwIfAborted()
    return { saves, status: warnings.length ? 'incomplete' : 'complete' }
  },
}
