#!/usr/bin/env bash
# Runs the lab. Set LAB_DB and LAB_REDIS to use servers you already have,
# otherwise throwaway containers are started and removed. Tables named outbox,
# orders, sagas, effects, stock and payments are dropped: use an empty database.
set -euo pipefail
cd "$(dirname "$0")"

if [[ -z "${LAB_DB:-}" ]]; then
  name="outbox-lab-$$"
  trap 'docker rm -fv "$name-pg" "$name-redis" >/dev/null 2>&1 || true' EXIT
  docker run -d --name "$name-pg" -p 127.0.0.1::5432 -e POSTGRES_PASSWORD=lab "${POSTGRES_IMAGE:-postgres:16}" >/dev/null
  docker run -d --name "$name-redis" -p 127.0.0.1::6379 redis:7 >/dev/null
  until docker exec "$name-pg" pg_isready -q -h 127.0.0.1 -U postgres; do sleep 1; done
  export LAB_DB="postgresql://postgres:lab@$(docker port "$name-pg" 5432/tcp | head -1)/postgres"
  export LAB_REDIS="redis://$(docker port "$name-redis" 6379/tcp | head -1)"
fi

npm ci --no-audit --no-fund --silent
for file in 0*.mjs; do echo "== $file"; node "$file"; done
bash 06-notify-throughput.sh
