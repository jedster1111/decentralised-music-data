import { entities } from './src/search/entities.ts'
import { hostedMetadata, metadataFile } from './src/session/oauth.ts'
import { catalogueSearch } from './scripts/localCatalogue.js'

export default {
  // Each independent client generates its own bindings before running its tests.
  test: { include: ['{src,scripts}/**/*.{test,spec}.{js,jsx,ts,tsx}'] },
  server: { watch: { ignored: ['**/.musicbrainz/**'] } },
  plugins: [
    {
      name: 'oauth-client-metadata',
      apply: (config, { command }) => command === 'build' && !config.build?.ssr,
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: metadataFile,
          source: JSON.stringify(hostedMetadata, null, 2),
        })
      },
    },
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
