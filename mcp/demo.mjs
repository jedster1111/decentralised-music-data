import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const client = new Client({ name: 'music-library-demo', version: '0.1.0' })
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [fileURLToPath(new URL('./dist/index.js', import.meta.url))],
})

try {
  await client.connect(transport)
  const { tools } = await client.listTools()
  console.error(
    'Discovered tools',
    tools.map((tool) => tool.name),
  )
  const tool = tools.find((tool) => tool.name === 'get_library')
  if (!tool) throw new Error('Missing get_library')

  const result = await client.callTool({
    name: tool.name,
    arguments: { handle: 'music-data-test.bsky.social' },
  })
  if (result.isError) {
    console.error(result.content)
    process.exitCode = 1
  } else {
    console.log(JSON.stringify(result.structuredContent, null, 2))
    if (!result.structuredContent.complete) process.exitCode = 1
  }
} finally {
  await client.close()
}
