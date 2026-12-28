#!/usr/bin/env bash
# Tests the Fargate configuration with a mocked AWS provider: no account, no credentials, no resources.
# Then breaks it in five ways to see that a test notices. Set TERRAFORM to use another binary.
set -euo pipefail
terraform="${TERRAFORM:-terraform}"
source="$(cd "$(dirname "$0")/fargate" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN AWS_PROFILE
cp -r "$source/." "$work"
cd "$work"
"$terraform" fmt -check -recursive
"$terraform" init -no-color | grep "Installed hashicorp"
"$terraform" validate -no-color
"$terraform" test -no-color

# broken NAME FILE FROM TO: changes one line, expects a failing test, restores the file.
broken() {
  cp "$2" "$work/original"
  sed -i.bak "s|$3|$4|" "$2"
  if cmp -s "$2" "$work/original"; then echo "NOT CHANGED: $1"; exit 1; fi
  if "$terraform" test -no-color >"$work/out" 2>&1; then echo "MISSED: $1"; else echo "caught: $1"; fi
  cp "$work/original" "$2"
}
broken "drain for 5 seconds" main.tf 'deregistration_delay = .*' 'deregistration_delay = 5'
broken "default idle timeout" main.tf 'idle_timeout  *= .*' 'idle_timeout = 60'
broken "no rollback" main.tf 'rollback = true' 'rollback = false'
broken "public address" main.tf 'assign_public_ip = false' 'assign_public_ip = true'
broken "any branch can deploy" deploy-role.tf ':environment:production' ':*'
