#!/usr/bin/env bash
# Runs the whole lab against a local S3 server and a throwaway Postgres container.
set -euo pipefail

lab="$(cd "$(dirname "$0")" && pwd)"
python="${PYTHON:-python3}"
name="terraform-lab-$$"
port="${S3_PORT:-5555}"
export S3_ENDPOINT="http://127.0.0.1:$port"

"$python" -m moto.server -p "$port" >/dev/null 2>&1 &
s3=$!
trap 'kill "$s3" 2>/dev/null || true; docker rm -fv "$name" >/dev/null 2>&1 || true' EXIT

docker run -d --name "$name" -p 127.0.0.1::5432 -e POSTGRES_PASSWORD=lab "${POSTGRES_IMAGE:-postgres:16}" >/dev/null
until docker exec "$name" pg_isready -q -h 127.0.0.1 -U postgres; do sleep 1; done
LAB_PG_PORT="$(docker port "$name" 5432/tcp | head -1 | sed 's/.*://')"
export LAB_PG_PORT

for file in "$lab"/0*.py; do
  echo "== $(basename "$file")"
  "$python" "$file"
done
echo "== 07_module_test.sh"
bash "$lab/07_module_test.sh"
