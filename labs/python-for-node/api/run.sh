#!/usr/bin/env bash
# Starts both servers and runs the comparison. One process each.
set -euo pipefail
cd "$(dirname "$0")"
export PY=http://127.0.0.1:8000 JS=http://127.0.0.1:8001 NO_PROXY=127.0.0.1
uv sync -q; [ -d node_modules ] || npm ci --silent
.venv/bin/uvicorn app:app --port 8000 --log-level warning & py=$!
NODE_ENV=production node server.mjs & js=$!
trap 'kill $py $js' EXIT
until curl -sf "$PY/health" >/dev/null && curl -sf "$JS/health" >/dev/null; do sleep 0.2; done

# load <label> <url> [autocannon options]: print requests per second, p99 in ms and errors
load() {
  local label=$1 url=$2; shift 2
  npx autocannon -j -c 50 -d 4 "$@" "$url" 2>/dev/null | LABEL="$label" node -pe '
    const r = JSON.parse(require("fs").readFileSync(0));
    `${process.env.LABEL.padEnd(34)} ${Math.round(r.requests.average)} ${r.latency.p99} ${r.non2xx + r.errors}`'
}
order=(-m POST -H content-type=application/json -b '{"book_id":7,"quantity":2}')

echo "== same body, two servers"; bash contract.sh
echo "== 100 requests that each wait 100 ms"
node waiting.mjs "$PY" /wait/blocking /wait/thread /wait/await
node waiting.mjs "$JS" /wait/await
echo "== 50 connections: requests per second, p99 in ms, errors"
for round in 1 2 3; do
  load "fastapi GET /health" "$PY/health"
  load "express GET /health" "$JS/health"
  load "fastapi POST" "$PY/orders/strict" "${order[@]}"
  load "express POST" "$JS/orders" "${order[@]}"
  load "fastapi POST, def dependency" "$PY/orders" "${order[@]}"
  load "fastapi POST, async dependency" "$PY/orders/async-user" "${order[@]}"
done
