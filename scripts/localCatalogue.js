import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createSearch, validatedSearch } from './musicbrainz.js'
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
      if (typeof row?.id !== 'string' || typeof row.title !== 'string') continue
      rows.set(row.id, { row, title: searchable(row.title), artist: searchable(artistNames(row)) })
    }
  }
  return [...rows.values()]
}

function localSearch(pages) {
  const catalogue = {
    recordings: indexRows(pages, 'recordings'),
    'release-groups': indexRows(pages, 'release-groups'),
  }
  return validatedSearch((title, artist, kind) => {
    const field = kind === 'release' ? 'release-groups' : 'recordings'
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
  if (mode === 'live') return createSearch(request)
  if (mode === 'record')
    return createSearch(request, (key, body) => saveResponse(directory, key, body))
  return localSearch([starterCatalogue, ...(await loadResponses(directory))])
}
