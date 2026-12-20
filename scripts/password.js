import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
export async function password() {
  if (!process.stdin.isTTY || !process.stdout.isTTY)
    throw new Error('Run in an interactive terminal.')
  const silent = new Writable({
    write(chunk, encoding, done) {
      done()
    },
  })
  const prompt = createInterface({ input: process.stdin, output: silent, terminal: true })
  try {
    process.stdout.write('Test account app password (hidden, Enter to publish): ')
    const value = (await prompt.question('')).trim()
    if (!value) throw new Error('Cancelled.')
    return value
  } finally {
    prompt.close()
    console.log()
  }
}
