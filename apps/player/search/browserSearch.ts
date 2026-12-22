import { createSearch, inMemorySchedule, type Schedule, type Timing } from './catalogueRequest'

const key = 'musicbrainz.cooldown'

// Keep queries and results in this tab. Only the deadline and backoff cross tabs.
export function browserSchedule(): Schedule {
  const local = inMemorySchedule()
  return (run) => {
    if (!navigator.locks) return local(run)
    return navigator.locks.request(key, { ifAvailable: true }, async (lock) => {
      if (!lock)
        return {
          status: 429,
          body: { error: 'Another tab is searching. Please try again shortly.' },
        }

      return local(async (timing) => {
        loadTiming(timing)
        const pending = run(timing)
        // Reserve the interval even if the tab closes before the response arrives.
        saveTiming(timing)
        try {
          return await pending
        } finally {
          saveTiming(timing)
        }
      })
    })
  }
}

function loadTiming(timing: Timing) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (Number.isSafeInteger(saved?.nextAllowed) && saved.nextAllowed > timing.nextAllowed) {
      timing.nextAllowed = saved.nextAllowed
      timing.failureSeconds = [5, 10, 20, 40, 60].includes(saved.failureSeconds)
        ? saved.failureSeconds
        : 5
    }
  } catch {
    // Storage can be unavailable. Keep enforcing this tab's cooldown.
  }
}

function saveTiming(timing: Timing) {
  try {
    localStorage.setItem(key, JSON.stringify(timing))
  } catch {
    // A browser may allow reads but block writes.
  }
}

export const scheduleMusicBrainz = browserSchedule()
export const browserSearch = createSearch((url, options) => fetch(url, options), {
  schedule: scheduleMusicBrainz,
})
