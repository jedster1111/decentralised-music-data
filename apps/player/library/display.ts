import { collections, type Save } from './library'

import { formatCredits } from '../../../shared/credits'
export { formatCredits }

export function formatDuration(ms?: number) {
  if (!ms) return undefined
  const seconds = Math.round(ms / 1000)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

export function describe(value: Save['value']) {
  if (value.$type === collections.artist.$type) return { title: value.name }
  const details =
    value.$type === collections.track.$type
      ? [value.version, value.release?.title, formatDuration(value.durationMs)]
          .filter(Boolean)
          .join(' · ')
      : undefined
  return { title: value.title, credit: formatCredits(value.artistCredits), details }
}

export function search(saves: Save[], query: string) {
  const term = query.trim().toLowerCase()
  return saves.filter(({ value }) => {
    const { title, credit, details } = describe(value)
    return [title, credit, details].some((text) => text?.toLowerCase().includes(term))
  })
}
