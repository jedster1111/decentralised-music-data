import { oauthMetadata } from '../../scripts/oauthMetadata.js'
import { hostedMetadata } from './oauth.ts'

export default {
  plugins: [oauthMetadata(hostedMetadata)],
}
