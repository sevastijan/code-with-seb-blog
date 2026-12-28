#!/usr/bin/env bash
# Start a database with two CPU cores and run the cost test against it.
set -euo pipefail
cd "$(dirname "$0")"
export NAME=mt-cost
docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" --cpus 2 --shm-size 256m -p 127.0.0.1:55432:5432 -e POSTGRES_PASSWORD=lab \
  postgres:18-alpine -c max_parallel_workers_per_gather=0 >/dev/null
until docker exec "$NAME" psql -h 127.0.0.1 -U postgres -Atc 'select 1' >/dev/null 2>&1; do sleep 0.3; done
[ -d node_modules ] || npm install --silent
node cost.mjs
docker rm -f "$NAME" >/dev/null
