#!/usr/bin/env bash
# Runs the whole comparison from an empty database. Needs Docker and Node.js 22.18+ or 24.11+.
set -euo pipefail
cd "$(dirname "$0")"
PORT=55432
BASE="localhost:$PORT"
export DATABASE_URL="postgresql://postgres:lab@$BASE/postgres"
sql() { docker exec -i prisma8-lab psql -qU postgres "$@"; }
quiet() { grep -v "agent skills" || true; }

docker rm -f prisma8-lab >/dev/null 2>&1 || true
docker run -d --name prisma8-lab -e POSTGRES_PASSWORD=lab -p "$PORT:5432" postgres:18 >/dev/null
trap 'docker rm -f prisma8-lab >/dev/null' EXIT
until docker exec prisma8-lab psql -h localhost -U postgres -c 'select 1' >/dev/null 2>&1; do sleep 1; done
rm -rf v8/migrations v8/src/prisma

(cd v7 && npm ci --silent && npx prisma migrate deploy >/dev/null 2>&1 && npx prisma generate >/dev/null 2>&1)
(cd v8 && npm ci --silent && npx prisma contract emit >/dev/null 2>&1 && npx prisma db sign >/dev/null 2>&1)
echo "PostgreSQL $(sql -Atc 'show server_version'), Node.js $(node -v)"

for v in v7 v8; do
  echo; echo "### $v: behaviour"; sql < seed.sql; (cd $v && npx tsx behaviour.ts)
  echo; echo "### $v: BigInt";    sql < seed.sql; (cd $v && npx tsx bigint.ts)
done

cd v8
echo; echo "### ported route"; npx tsc -p . && echo "tsc: no errors"
sql < ../seed.sql; npx tsx ported.ts
echo; echo "### fixed route"; sql < ../seed.sql; npx tsx fixed.ts
npx tsx client-timeout.ts

echo; echo "### role with rights on public only"
sql -c "create role app login password 'app'; grant usage on schema public to app; grant select, insert, update, delete on all tables in schema public to app"
DATABASE_URL="postgresql://app:app@$BASE/postgres" npx tsx role.ts
echo "after the two grants:"
sql -c "grant usage on schema prisma to app; grant select on prisma.signatures to app"
DATABASE_URL="postgresql://app:app@$BASE/postgres" npx tsx role.ts

echo; echo "### database time zone Asia/Karachi"
sql -c "alter database postgres set timezone to 'Asia/Karachi'"; npx tsx tz.ts
sql -c "alter database postgres reset timezone"

echo; echo "### hand-written SQL and the baseline"
sql < ../custom.sql
npx prisma migration plan --name init >/dev/null 2>&1
echo "old database:"; npx prisma db migrate 2>&1 | quiet | grep "no operations"
sql -c "create database fresh"
npx prisma db migrate --db "postgresql://postgres:lab@$BASE/fresh" >/dev/null 2>&1
Q="select 'view ' || relname from pg_class where relname = 'published'
   union all select 'check ' || conname from pg_constraint where conname = 'price_positive'
   union all select 'index ' || indexname from pg_indexes where indexname = 'one_title_per_author' order by 1"
echo "custom objects in the old database:"; sql -Atc "$Q"
echo "custom objects in the new database:"; sql -d fresh -Atc "$Q"
for d in postgres fresh; do
  echo "db verify, $d:"; npx prisma db verify --db "postgresql://postgres:lab@$BASE/$d" 2>&1 | grep -E "✔ The|✘" || true
  echo "db verify --strict, $d:"; npx prisma db verify --strict --db "postgresql://postgres:lab@$BASE/$d" 2>&1 | grep -E "✔ The|✘|why|extra|one_title|price_pos|published" || true
done
