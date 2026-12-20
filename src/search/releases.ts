import type { Track } from '../library/library'

type ReleaseContext = NonNullable<Track['release']>
export type Edition = {
  editionId: string
  key: string
  context: ReleaseContext
  official: boolean
  label: string
  alternate: boolean
  albumOrSingle: boolean
  compilation: boolean
}

export type ReleaseSummary = {
  options: { context: ReleaseContext; label: string }[]
  appearances: number
  alternateOnly: boolean
}

export function summarizeReleases(releases: readonly Edition[]): ReleaseSummary {
  const official = releases.filter((r) => r.official)
  const preferred = official.filter((r) => r.albumOrSingle)
  const appearances = new Set(preferred.map((r) => r.editionId || r.context.title)).size
  const choices = official.length ? official : releases
  const lead = preferred[0] ?? choices.find((r) => !r.compilation) ?? choices[0]

  return {
    options: releaseOptions(lead, [...official, ...releases]),
    appearances,
    alternateOnly: choices.length > 0 && choices.every((r) => r.alternate),
  }
}

// The first edition supplies the label. Title-only entries share a fallback
// key with each other, never with a known group of the same name.
function releaseOptions(lead: Edition | undefined, editions: Edition[]) {
  const groups = new Map<string, Edition>()
  if (lead) groups.set(lead.key, lead)
  for (const release of editions) {
    if (!groups.has(release.key)) groups.set(release.key, release)
  }
  const counts = new Map<string, number>()
  for (const { context } of groups.values())
    counts.set(context.title, (counts.get(context.title) ?? 0) + 1)
  return Array.from(groups.values(), ({ context, label }) => {
    const suffix =
      counts.get(context.title) === 1 ? '' : (context.catalogueIds?.[0] ?? 'Title only')
    return { context, label: [context.title, label, suffix].filter(Boolean).join(' · ') }
  })
}
