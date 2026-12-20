import type { ListenerCollection } from '../library/useListenerLibrary'
import { useState } from 'react'
import type { SearchResults } from './searchCatalogue'
import { ResultRows } from './ResultRows'

export type Order = 'suggested' | 'original'

const rankingNotes = {
  artist: 'Favours exact artist names.',
  track:
    'Favours exact matches and tracks on official albums and singles. Live versions, remixes and videos usually appear lower.',
  release: 'Favours exact title and artist matches.',
}
const pageSize = 10

function orderedMatches(results: SearchResults, order: Order) {
  return order === 'suggested' ? results.suggested : results.matches
}

function ResultStatus({
  results,
  shown,
  noun,
}: {
  noun: string
  results: SearchResults
  shown: number
}) {
  const { matches, skipped, total } = results
  const retrieved = matches.length + skipped
  const count = total > shown ? shown + ' of ' + total : shown
  const emptyMessage = skipped ? 'No readable ' + noun + '.' : 'No ' + noun + ' found.'
  return (
    <p role="status">
      {matches.length ? 'Showing ' + count + (total === 1 ? ' match.' : ' matches.') : emptyMessage}
      {skipped > 0 && ' Skipped ' + skipped + ' invalid results.'}
      {total > retrieved && ' Only the first ' + retrieved + ' were retrieved.'}
    </p>
  )
}

// Pagination and the preview belong to one search. Order survives a new submission.
export function ResultList({
  library,
  results,
  order,
  setOrder,
}: {
  library: ListenerCollection
  results: SearchResults
  order: Order
  setOrder: (order: Order) => void
}) {
  const { did, addSave } = library
  const [selected, setSelected] = useState('')
  const [limit, setLimit] = useState(pageSize)
  const matches = orderedMatches(results, order)
  const visible = matches.slice(0, limit)

  function changeOrder(next: Order) {
    const sorted = orderedMatches(results, next)
    const position = sorted.findIndex((match) => match.id === selected)
    if (position >= limit) setLimit((Math.floor(position / pageSize) + 1) * pageSize)
    setOrder(next)
  }

  return (
    <>
      <div className="result-order">
        <ResultStatus noun={library.kind + 's'} results={results} shown={visible.length} />
        {results.matches.length > 1 && (
          <label>
            Order
            <select
              value={order}
              onChange={(event) =>
                changeOrder(event.target.value === 'suggested' ? 'suggested' : 'original')
              }
            >
              <option value="suggested">Suggested</option>
              <option value="original">MusicBrainz</option>
            </select>
          </label>
        )}
      </div>
      {order === 'suggested' && results.matches.length > 1 && (
        <small className="ranking-note">{rankingNotes[library.kind]}</small>
      )}
      {visible.length > 0 && (
        <ResultRows
          key={did ? did + String(!!addSave) : 'anonymous'}
          library={library}
          visible={visible}
          selected={selected}
          setSelected={setSelected}
        />
      )}
      {visible.length < matches.length && (
        <button type="button" onClick={() => setLimit((current) => current + pageSize)}>
          Show more
        </button>
      )}
    </>
  )
}
