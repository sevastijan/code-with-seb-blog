#!/usr/bin/env bash
# Runs the whole lab against a throwaway Postgres container.
set -euo pipefail

lab="$(cd "$(dirname "$0")" && pwd)"
python="${PYTHON:-python3}"
name="langgraph-lab-$$"
image="${POSTGRES_IMAGE:-postgres:16}"
trap 'docker rm -fv "$name" >/dev/null 2>&1 || true' EXIT
export LANGSMITH_TRACING=false

docker run -d --name "$name" -p 127.0.0.1::5432 -e POSTGRES_PASSWORD=lab "$image" >/dev/null
until docker exec "$name" pg_isready -q -h 127.0.0.1 -U postgres; do sleep 1; done
port="$(docker port "$name" 5432/tcp | head -1 | sed 's/.*://')"

# 03_storage.py empties its database, so every script gets its own.
for file in "$lab"/0*.py; do
  db="$(basename "$file" .py)"
  echo "== $db"
  docker exec "$name" createdb -U postgres "$db"
  LAB_DB="postgresql://postgres:lab@127.0.0.1:$port/$db" "$python" "$file"
done
