import { entities } from './search/entities.ts'
import { hostedMetadata } from './session/oauth.ts'
import { catalogueSearch } from '../../scripts/localCatalogue.js'
import { oauthMetadata } from '../../scripts/oauthMetadata.js'

export default {
  server: { watch: { ignored: ['**/.musicbrainz/**'] } },
  plugins: [
    oauthMetadata(hostedMetadata),
    {
      name: 'local-catalogue-search',
      async configureServer(server) {
        if (['test', 'live'].includes(server.config.mode)) return
        const search = await catalogueSearch(server.config.mode)
        for (const [kind, entity] of Object.entries(entities)) {
          const path = '/api/' + entity + 's'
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
