#!/usr/bin/env bash
# Run before the environment credentials are supplied. No Terraform wrapper.
set -euo pipefail
test "$GITHUB_ACTIONS" = true
test "$RUNNER_ENVIRONMENT" = github-hosted
test -z "${RUNNER_DEBUG:-}"
aws --version
cd "$RUNNER_TEMP"
mkdir marker-bin
curl -fsSL https://releases.hashicorp.com/terraform/1.17.3/terraform_1.17.3_linux_amd64.zip -o cli.zip
echo 'c020da3e2b9e6ab1484119034bfe4233aa2b1669fc10e2455edded020ccd0510  cli.zip' | sha256sum -c -
unzip -q cli.zip terraform -d marker-bin
curl -fsSL https://github.com/FiloSottile/age/releases/download/v1.4.0/age-v1.4.0-linux-amd64.tar.gz -o age.tar.gz
echo '63d2f666efd5456eff86c956449ecb322f2b6eb6c5a5af4714ebb318650867cd  age.tar.gz' | sha256sum -c -
tar -xzf age.tar.gz -C marker-bin --strip-components=1 age/age
echo "$RUNNER_TEMP/marker-bin" >> "$GITHUB_PATH"
