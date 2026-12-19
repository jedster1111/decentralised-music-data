import { createSearch } from './scripts/musicbrainz.js'

export default {
  plugins: [
    {
      name: 'local-recording-search',
      configureServer(server) {
        const search = createSearch()
        server.middlewares.use('/api/recordings', async (req, res) => {
          // Only accept explicit requests from the local app, never cross-site embeds.
          if (
            req.method !== 'GET' ||
            req.headers['sec-fetch-site'] !== 'same-origin' ||
            req.headers['x-recording-search'] !== '1'
          ) {
            res.writeHead(403).end()
            return
          }
          const params = new URL(req.url, 'http://localhost').searchParams
          const result = await search(params.get('title'), params.get('artist'))
          res.writeHead(result.status, {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
          })
          res.end(JSON.stringify(result.body))
        })
      },
    },
  ],
}
