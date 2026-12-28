#!/usr/bin/env bash
# Compares the original spec with every changed one, using three diff tools.
# "stops" means that the tool returned an exit code that fails a CI job.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p generated/bin
export GOBIN="$PWD/generated/bin"
[[ -x $GOBIN/oasdiff ]] || go install github.com/oasdiff/oasdiff@v1.46.0
[[ -x $GOBIN/openapi-changes ]] || go install github.com/pb33f/openapi-changes@v0.6.0
jar=generated/openapi-diff.jar
[[ -f $jar ]] || curl -sf -o "$jar" https://repo1.maven.org/maven2/org/openapitools/openapidiff/openapi-diff-cli/2.1.8/openapi-diff-cli-2.1.8-all.jar
node server.mjs --specs-only

verdict() { if "$@" >/dev/null 2>&1; then echo passes; else echo stops; fi; }

printf 'change\toasdiff\toasdiff --fail-on ERR\toasdiff --fail-on WARN\topenapi-changes\topenapi-diff\n'
for id in $(node -e "import('./changes.mjs').then(m => console.log(m.changes.map(c => c.id).join(' ')))"); do
  pair=(specs/base.json "specs/$id.json")
  printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$id" \
    "$(verdict "$GOBIN/oasdiff" breaking "${pair[@]}")" \
    "$(verdict "$GOBIN/oasdiff" breaking --fail-on ERR "${pair[@]}")" \
    "$(verdict "$GOBIN/oasdiff" breaking --fail-on WARN "${pair[@]}")" \
    "$(verdict "$GOBIN/openapi-changes" summary --no-logo "${pair[@]}")" \
    "$(verdict java -jar "$jar" --fail-on-incompatible "${pair[@]}")"
done
