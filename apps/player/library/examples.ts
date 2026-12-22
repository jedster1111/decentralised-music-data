import { readSave } from './library'

const files = import.meta.glob<unknown>('../../../examples/library/*/*.json', {
  eager: true,
  import: 'default',
})

export function loadExamples() {
  return Object.entries(files).map(([path, raw]) => {
    const [collection, filename] = path.split('/').slice(-2)
    try {
      return readSave(collection, filename.slice(0, -5), raw)
    } catch (error) {
      throw new Error(path + ' — ' + String(error), { cause: error })
    }
  })
}
