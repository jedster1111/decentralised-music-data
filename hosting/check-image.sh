#!/usr/bin/env bash
set -euo pipefail

image=${1:?expected a local image tag}
: "${GITHUB_SHA:?expected the source commit}" "${RUNNER_TEMP:?expected an empty runner directory}"

docker build --platform linux/amd64 --provenance=false --target catalogue \
  --label org.opencontainers.image.source=https://github.com/jedster1111/decentralised-music-data \
  --label org.opencontainers.image.revision="$GITHUB_SHA" \
  -f docker/catalogue.Dockerfile -t "$image" .
node scripts/checkCatalogueImage.js "$image"
node hosting/inspect-image.js "$image"
