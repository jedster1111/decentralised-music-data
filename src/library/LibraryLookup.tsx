type LibraryLookupProps = {
  onLoad: (account: string) => void
  onShowExamples: () => void
}

export function LibraryLookup({ onLoad, onShowExamples }: LibraryLookupProps) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onLoad(String(new FormData(event.currentTarget).get('account')))
      }}
    >
      <input name="account" required aria-label="Handle or DID" placeholder="Handle or DID" />
      <button>Load library</button>
      <button type="button" onClick={onShowExamples}>
        Local examples
      </button>
    </form>
  )
}
