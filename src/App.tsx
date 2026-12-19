import { LibraryView } from './LibraryView'
import { useLibrary, type LibraryData } from './useLibrary'

export function App({ examples }: { examples: LibraryData }) {
  const { state, load, showExamples } = useLibrary(examples)

  return (
    <main>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void load(String(new FormData(event.currentTarget).get('account')))
        }}
      >
        <input name="account" required aria-label="Handle or DID" placeholder="Handle or DID" />
        <button>Load library</button>
        <button type="button" onClick={showExamples}>
          Local examples
        </button>
      </form>
      {state.status === 'error' && <p role="alert">{state.message}</p>}
      {state.status === 'loading' && <p role="status">Loading public library…</p>}
      {state.status === 'ready' && <LibraryView key={state.data.identity?.did} {...state.data} />}
    </main>
  )
}
