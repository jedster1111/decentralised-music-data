import { metadataFile } from '../shared/oauth.ts'

export function oauthMetadata(metadata) {
  return {
    name: 'oauth-client-metadata',
    apply: (config, { command }) => command === 'build' && !config.build?.ssr,
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: metadataFile,
        source: JSON.stringify(metadata, null, 2),
      })
    },
  }
}
