#!/usr/bin/env bash
set -euo pipefail

app=${1:?expected artist or player}
image=${2:?expected a local image tag}
: "${GITHUB_SHA:?expected the source commit}" "${RUNNER_TEMP:?expected a runner directory}"
case "$app" in
  player) mode=cluster ;;
  artist) mode=production ;;
  *) exit 1 ;;
esac

site="apps/$app/dist"
node node_modules/vite/bin/vite.js build "apps/$app" --mode "$mode"
docker build --platform linux/amd64 --provenance=false --build-context "site=$site" \
  --label org.opencontainers.image.source=https://github.com/jedster1111/decentralised-music-data \
  --label org.opencontainers.image.revision="$GITHUB_SHA" \
  -f docker/browser.Dockerfile -t "$image" docker
node hosting/inspect-image.js "$image" "$app"

id=$(docker run -d --read-only --cap-drop ALL --security-opt no-new-privileges \
  -p 127.0.0.1::8080 "$image")
trap 'docker rm -f "$id" >/dev/null' EXIT
base="http://$(docker port "$id" 8080/tcp)"
headers="$RUNNER_TEMP/$app-headers"
# Docker can reset the first connection while the server is still starting.
curl -fsS --retry-all-errors --retry 3 -D "$headers" -o "$RUNNER_TEMP/$app.html" "$base/?code=test-callback"
cmp "$RUNNER_TEMP/$app.html" "$site/index.html"
grep -qi '^Cache-Control: no-store' "$headers"
curl -fsS -D "$headers" "$base/client-metadata.json" | cmp - "$site/client-metadata.json"
grep -qi '^Content-Type: application/json' "$headers"
grep -qi '^Cache-Control: no-store' "$headers"
for file in "$site"/assets/*; do
  curl -fsS -D "$headers" "$base/assets/${file##*/}" | cmp - "$file"
  grep -qi '^Cache-Control: .*immutable' "$headers"
done
test "$(curl -sS -D "$headers" -o /dev/null -w '%{http_code}' "$base/assets/missing.js?q=test-search")" = 404
grep -qi '^Cache-Control: no-store' "$headers"
logs=$(docker logs "$id" 2>&1)
[[ "$logs" != *test-callback* && "$logs" != *test-search* ]]
