#!/usr/bin/env bash
# Runs the checks from the articles, including the cases that must fail.
set -euo pipefail
cd "$(dirname "$0")"
structurizr="${STRUCTURIZR:-java -jar structurizr.war}"
work="$(mktemp -d)"
quiet() { grep -v 'JAVA_\|INFO' || true; }

echo "== inspect the workspace"
$structurizr inspect -workspace workspace.dsl 2>&1 | quiet

echo "== rename one container"
sed 's/container "API"/container "Core API"/' workspace.dsl > "$work/renamed.dsl"
cp -r docs decisions "$work"
for name in workspace renamed; do
  dsl="workspace.dsl"; [ "$name" = renamed ] && dsl="$work/renamed.dsl"
  $structurizr export -workspace "$dsl" -format mermaid -output "$work/$name" >/dev/null 2>&1
done
echo "lines changed in the model: $(diff workspace.dsl "$work/renamed.dsl" | grep -c '^>' || true)"
echo "lines changed in the diagrams: $(diff -r "$work/workspace" "$work/renamed" | grep -c '^>' || true)"
echo "diagrams changed: $(diff -rq "$work/workspace" "$work/renamed" | wc -l)"

echo "== compare the model with Compose"
$structurizr export -workspace workspace.dsl -format json -output "$work/json" >/dev/null 2>&1
model="$(ls "$work"/json/*.json)"
node drift.mjs "$model" $(docker compose -f compose.yaml config --services) && echo "same"
node drift.mjs "$model" web api db queue search || echo "exit $?"

echo "== decision records"
node adr.mjs check decisions && echo "valid"
sed -i.bak 's/^Superseded by.*/Accepted/' "$work/decisions/0002-send-email-inside-the-request.md"
node adr.mjs check "$work/decisions" || echo "exit $?"
node adr.mjs for decisions apps/api/src/orders/create.ts
