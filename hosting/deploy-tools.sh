#!/usr/bin/env bash
# Run before the environment credentials are supplied. No Terraform wrapper.
set -euo pipefail
test "$GITHUB_ACTIONS" = true
test "$RUNNER_ENVIRONMENT" = github-hosted
test -z "${RUNNER_DEBUG:-}"
aws --version
cd "$RUNNER_TEMP"
mkdir deploy-bin
curl -fsSL https://releases.hashicorp.com/terraform/1.17.3/terraform_1.17.3_linux_amd64.zip -o cli.zip
echo 'c020da3e2b9e6ab1484119034bfe4233aa2b1669fc10e2455edded020ccd0510  cli.zip' | sha256sum -c -
unzip -q cli.zip terraform -d deploy-bin
echo "$RUNNER_TEMP/deploy-bin" >> "$GITHUB_PATH"
