import { createServer } from 'vite'

async function start(app, port) {
  const server = await createServer({
    root: 'apps/' + app,
    server: { host: '127.0.0.1', port, strictPort: true },
  })
  await server.listen()
  console.log(app + '  http://127.0.0.1:' + port + '/')
}

await start('player', 5174)
await start('artist', 5180)
