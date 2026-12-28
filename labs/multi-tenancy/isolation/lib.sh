#!/usr/bin/env bash
# Shared helpers for the multi-tenancy tests: one disposable PostgreSQL in Docker.
set -euo pipefail

NAME="${NAME:-mt-postgres}"
IMAGE="${IMAGE:-postgres:18-alpine}"

# Start a fresh server. Durability stays on, as in production.
start_server() {
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  docker run -d --name "$NAME" --shm-size 256m -e POSTGRES_PASSWORD=lab "$IMAGE" "$@" >/dev/null
  until docker exec "$NAME" psql -h 127.0.0.1 -U postgres -Atc 'select 1' >/dev/null 2>&1; do sleep 0.3; done
}

# Run SQL from an argument or from standard input. First argument: database.
sql() {
  local db="$1"; shift
  if (($#)); then docker exec "$NAME" psql -U postgres -d "$db" -v ON_ERROR_STOP=1 -qAt -c "$1"
  else docker exec -i "$NAME" psql -U postgres -d "$db" -v ON_ERROR_STOP=1 -qAt; fi
}

# Print the wall time of a command in seconds.
timed() {
  local start end
  start=$(date +%s.%N); "$@" >/dev/null; end=$(date +%s.%N)
  awk -v a="$start" -v b="$end" 'BEGIN { printf "%.1f s", b - a }'
}
