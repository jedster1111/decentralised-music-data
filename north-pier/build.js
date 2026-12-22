import { cpSync, mkdirSync, writeFileSync } from 'node:fs'

// No bundler or package install needed. The whole local demo travels with dist/.
mkdirSync('dist', { recursive: true })
for (const path of ['audio', 'public', 'fixtures.js', 'server.js', 'apple.js']) {
  cpSync(path, 'dist/' + path, { recursive: true })
}
writeFileSync('dist/package.json', JSON.stringify({ private: true, type: 'module' }))
