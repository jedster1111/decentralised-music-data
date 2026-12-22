import { entities } from '../apps/player/search/entities.ts'
import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createSearch, validatedSearch } from '../apps/player/search/catalogueRequest.ts'
import { starterCatalogue } from './starterCatalogue.js'

async function saveResponse(directory, key, body) {
  await mkdir(directory, { recursive: true })
  const file = join(directory, createHash('sha256').update(key).digest('hex') + '.json')
  await writeFile(file + '.tmp', JSON.stringify(body))
  await rename(file + '.tmp', file)
}

async function loadResponses(directory) {
  const files = await readdir(directory).catch((error) => {
    if (error.code === 'ENOENT') return []
    throw error
  })
  const pages = []
  for (const file of files.sort()) {
    if (file.endsWith('.json'))
      pages.push(JSON.parse(await readFile(join(directory, file), 'utf8')))
  }
  return pages.sort((a, b) => String(a.created ?? '').localeCompare(String(b.created ?? '')))
}

function searchable(text) {
  const lower = text.toLowerCase()
  return lower.replace(/[^\p{L}\p{N}]+/gu, '') || lower
}

function artistNames(row) {
  const parts = row['artist-credit']
  if (!Array.isArray(parts)) return ''
  return parts.map((part) => (part?.name ?? '') + (part?.joinphrase ?? '')).join(' ')
}

function indexRows(pages, field) {
  const rows = new Map()
  for (const page of pages) {
    if (!Array.isArray(page[field])) continue
    for (const row of page[field]) {
      if (typeof row?.id !== 'string') continue
      const title = field === 'artists' ? '' : row.title
      const artist = field === 'artists' ? row.name : artistNames(row)
      if (typeof title !== 'string' || typeof artist !== 'string') continue
      rows.set(row.id, { row, title: searchable(title), artist: searchable(artist) })
    }
  }
  return [...rows.values()]
}

function localSearch(pages) {
  const catalogue = Object.fromEntries(
    Object.values(entities).map((entity) => {
      const field = entity + 's'
      return [field, indexRows(pages, field)]
    }),
  )
  return validatedSearch((title, artist, kind) => {
    const field = entities[kind] + 's'
    const term = searchable(title)
    const credit = searchable(artist)
    const matches = catalogue[field].filter(
      (item) =>
        (item.title.includes(term) || (!credit && item.artist.includes(term))) &&
        item.artist.includes(credit),
    )
    return {
      status: 200,
      body: { count: matches.length, [field]: matches.slice(0, 100).map((item) => item.row) },
    }
  }, true)
}

export async function catalogueSearch(mode, directory = '.musicbrainz', request = fetch) {
  const identified = (url, options) =>
    request(url, {
      ...options,
      headers: {
        'User-Agent':
          'DecentralisedMusicData/0.1 (https://github.com/jedster1111/decentralised-music-data)',
      },
    })
  if (mode === 'record')
    return createSearch(identified, { record: (key, body) => saveResponse(directory, key, body) })
  return localSearch([starterCatalogue, ...(await loadResponses(directory))])
}
