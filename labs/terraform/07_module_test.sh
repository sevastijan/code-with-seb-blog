#!/usr/bin/env bash
# Tests an AWS module with a mocked provider: no account, no credentials.
set -euo pipefail
terraform="${TERRAFORM:-terraform}"
work="$(mktemp -d)"
cp -r "$(dirname "$0")/module-test/." "$work"
cd "$work"
unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_PROFILE
"$terraform" init -no-color | grep Installed
du -sh .terraform
time "$terraform" test -no-color
# The test has to fail when the module breaks its promise.
sed -i.bak 's/block_public_policy     = true/block_public_policy     = false/' main.tf
"$terraform" test -no-color || echo "exit $?"
