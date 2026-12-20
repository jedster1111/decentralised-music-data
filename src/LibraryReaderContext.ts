import { createContext } from 'react'
import type { LibraryReader } from './library/LibraryReader'
import { pdsLibraryReader } from './reader/pdsLibraryReader'

export const LibraryReaderContext = createContext<LibraryReader>(pdsLibraryReader)
