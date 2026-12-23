#!/usr/bin/env bash
set -euo pipefail

app=${1:?expected a checked app}
image="ghcr.io/$GITHUB_REPOSITORY/$app"
source="https://github.com/$GITHUB_REPOSITORY"

# Checks can finish out of push order. A later push compares against the last
# promoted revision even when an earlier run stopped before tagging.
skip_superseded_release() {
  local tip
  tip=$(git ls-remote --exit-code "$source" refs/heads/main | cut -f1)
  if [[ "$tip" != "$GITHUB_SHA" ]]; then
    echo "Skipped $app at $GITHUB_SHA. Main is now at $tip." >> "$GITHUB_STEP_SUMMARY"
    exit 0
  fi
}
skip_superseded_release

(
  cd "$RUNNER_TEMP/tools"
  curl -fsSLO https://github.com/fluxcd/flux2/releases/download/v2.10.2/flux_2.10.2_linux_amd64.tar.gz
  echo "bb8d4e122bbd22224ecbbd519e0ef65d74e2468410f4293ad56926d1db769544  flux_2.10.2_linux_amd64.tar.gz" | sha256sum -c -
  tar -xzf flux_2.10.2_linux_amd64.tar.gz flux
)

# Give credentials only to pushes and promotion. Both digest pulls use an empty config.
auth=$(mktemp -d)
anonymous=$(mktemp -d)
export DOCKER_CONFIG="$anonymous"
trap 'docker --config "$auth" logout ghcr.io' EXIT
echo "$GH_TOKEN" | docker --config "$auth" login ghcr.io -u "$GITHUB_ACTOR" --password-stdin
unset GH_TOKEN
DOCKER_CONFIG="$auth" docker push "$image:$GITHUB_SHA"
digest=$(docker buildx imagetools inspect "$image:$GITHUB_SHA" --format '{{.Manifest.Digest}}')
[[ "$digest" =~ ^sha256:[0-9a-f]{64}$ ]]
docker pull "$image@$digest"
test "$(docker image inspect --format '{{.Id}}' "$image@$digest")" = "$(cat "$RUNNER_TEMP/image-id")"

release=$(mktemp -d)
node hosting/kubernetes/deployment.js "$app" "$image@$digest" "$GITHUB_SHA" > "$release/deployment.yaml"
manifest=$(DOCKER_CONFIG="$auth" flux push artifact "oci://$image:deployment-$GITHUB_SHA" \
  --path="$release" --source="$source" --revision="main@sha1:$GITHUB_SHA" --output=json | jq -er .digest)
[[ "$manifest" =~ ^sha256:[0-9a-f]{64}$ ]]
copy=$(mktemp -d)
flux pull artifact "oci://$image@$manifest" --output="$copy"
diff -r "$release" "$copy"

skip_superseded_release
DOCKER_CONFIG="$auth" flux tag artifact "oci://$image@$manifest" --tag deployment
{
  echo "### Published $app from $GITHUB_SHA"
  echo "- Image \`$image@$digest\`"
  echo "- Deployment \`$image@$manifest\`"
} >> "$GITHUB_STEP_SUMMARY"
