import { createSearch } from './scripts/musicbrainz.js'

export default {
  plugins: [
    {
      name: 'local-catalogue-search',
      configureServer(server) {
        const search = createSearch()
        for (const [path, kind] of [
          ['/api/recordings', 'track'],
          ['/api/release-groups', 'release'],
        ]) {
          server.middlewares.use(path, async (req, res) => {
            // Only accept explicit requests from the local app, never cross-site embeds.
            if (
              req.method !== 'GET' ||
              req.headers['sec-fetch-site'] !== 'same-origin' ||
              req.headers['x-catalogue-search'] !== '1'
            ) {
              res.writeHead(403).end()
              return
            }
            const params = new URL(req.url, 'http://localhost').searchParams
            const result = await search(params.get('title'), params.get('artist'), kind)
            res.writeHead(result.status, {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store',
            })
            res.end(JSON.stringify(result.body))
          })
        }
      },
    },
  ],
}
