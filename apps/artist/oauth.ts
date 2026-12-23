import { registerClient } from '../../shared/oauth.ts'
import {
  profile,
  recording,
  release,
} from '../../shared/generated/uk/co/jedthompson/music/catalogue.ts'

export const createSingle = [recording.$type, release.$type].map(
  (type) => 'repo:' + type + '?action=create',
)
export const createProfile = 'repo:' + profile.$type + '?action=create'
export const updateProfile = 'repo:' + profile.$type + '?action=update'
export const editRecording = 'repo:' + recording.$type + '?action=update'
export const artistScope = [
  'atproto',
  ...createSingle,
  createProfile,
  updateProfile,
  editRecording,
].join(' ')

export const { hostedMetadata, clientIdFor } = registerClient({
  name: 'Decentralised Music Data · Artist',
  hostedOrigin: 'https://artist.jedthompson.co.uk',
  localOrigin: 'http://127.0.0.1:5180',
  scope: artistScope,
})
