# Music Library MCP server

Which artists did the listener save, and which ones appear only in track credits? This local Model Context Protocol (MCP) server lets an agent answer that question from the same public records [Player](../README.md) reads.

It offers one read-only tool, `get_library(handle)`, for `music-data-test.bsky.social`. You can try it without an agent, a sign-in or any other app running.

## Try it live

From `mcp/` with Node.js 26 LTS and npm 12, run the following commands. This directory has its own dependencies.

```sh
npm ci
npm run check
npm run demo
```

The check builds and tests the server offline. The demo starts it, calls `get_library` over standard input and output (stdio) and prints the live result as JSON. Look for `"complete": true` and compare `artists` with the credits under `tracks`. A partial result or tool error gives a nonzero exit code.

## Connect an agent

Add a local stdio server in your MCP client. Set the command to `node` and pass the **absolute path** to `mcp/dist/index.js` as its only argument. For example, in clients using `mcpServers`, replace the path in this configuration.

```json
{
  "mcpServers": {
    "music-library": {
      "command": "node",
      "args": ["/absolute/path/to/decentralised-music-data/mcp/dist/index.js"]
    }
  }
}
```

Ask the agent these questions.

> Use get_library for music-data-test.bsky.social. Which artists have I saved? Which other artists appear in the credits of my saved tracks?

> Show the AT URIs of the public records that support your answer.

## Interpreting a result

Each entry in `artists`, `releases` or `tracks` contains its `uri` and original record `value`. Only `artists` establishes artist saves. Use `tracks[].value.artistCredits` for track credits. A release credit or a track’s associated release creates no additional save. The [Lexicon reference](../docs/lexicons.md#fields) explains the optional fields.

Check `complete` before drawing conclusions about missing saves. When false, `issues` identifies the affected collections. The tool keeps readable saves and flags malformed records, repeated addresses and interrupted pagination. An empty, complete library has three empty arrays and no issues. Reads span separate requests, so concurrent edits may still affect the result.

## Build and test offline

After installation, `npm run check` runs `npm run build` and `npm test` without network access. The build generates local TypeScript validators from the [shared Lexicons](../lexicons/uk/co/jedthompson/music/library/) and compiles the server into `dist/`. Rebuild after changing the source or Lexicons. The tests use an in-memory MCP client, simulated public responses and the [four examples](../examples/library/). No root install is required.

## How the server reads public data

The server resolves the handle through Bluesky’s public API and checks the expected DID and claimed handle at PLC Directory. It reads directly from the advertised HTTPS PDS on a `bsky.network` subdomain. Redirects are disabled. A failed identity or PDS check returns a tool error. This demo requests 100 records per page and stops after ten pages per collection, five seconds per request or twenty seconds overall. Catalogue references stay as supplied and are never fetched.
