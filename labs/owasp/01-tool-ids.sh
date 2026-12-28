#!/usr/bin/env bash
# Shows what "LLM06" means in the newest release of three red-team tools.
# Downloads the packages to a temporary folder and runs none of their code.
set -euo pipefail
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"

npm pack promptfoo --silent >/dev/null
mkdir promptfoo && tar xzf promptfoo-*.tgz -C promptfoo
python3 -m pip download -q --no-deps --only-binary :all: garak deepteam
for wheel in *.whl; do python3 -m zipfile -e "$wheel" "${wheel%%-*}"; done
ls *.tgz *.whl

echo "--- garak"
grep -i 'owasp:llm06' garak/garak/data/tags.misp.tsv | cut -f1,2
echo "--- deepteam"
grep -o 'LLM06:20[0-9]* [A-Za-z ]*' deepteam/deepteam/frameworks/owasp/risk_categories.py
echo "--- promptfoo"
file=$(grep -rl '"owasp:llm:06": {' promptfoo/package/dist | head -1)
grep -A3 '"owasp:llm:06": {' "$file"
echo "--- promptfoo, supply chain"
grep -A3 '"owasp:llm:03": {' "$file"
