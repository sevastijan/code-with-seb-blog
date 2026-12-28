#!/usr/bin/env bash
# Runs the whole lab in a throwaway container. Files must run in order.
set -euo pipefail

lab="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
name="pgvector-lab-$$"
image="${PGVECTOR_IMAGE:-pgvector/pgvector:0.8.5-pg16}"
trap 'docker rm -fv "$name" >/dev/null 2>&1 || true; rm -rf "$work"' EXIT

(cd "$work" && python3 "$lab/gen.py")

docker run -d --name "$name" --shm-size=2g -e POSTGRES_PASSWORD=lab "$image" \
  -c shared_buffers=2GB -c maintenance_work_mem=1500MB \
  -c max_parallel_maintenance_workers=4 -c work_mem=32MB \
  -c random_page_cost=1.1 -c effective_cache_size=4GB -c jit=off >/dev/null

# TCP is only up after the init phase, so this does not match the temporary server.
until docker exec "$name" pg_isready -q -h 127.0.0.1 -U postgres; do sleep 1; done

docker cp "$work/items.tsv" "$name:/tmp/items.tsv"
docker cp "$work/queries.tsv" "$name:/tmp/queries.tsv"
docker exec "$name" psql -U postgres -q -c 'CREATE EXTENSION vector'

for file in "$lab"/setup.sql "$lab"/0*.sql; do
  echo "== $(basename "$file")"
  docker exec -i "$name" psql -U postgres -q -v ON_ERROR_STOP=1 < "$file"
done
