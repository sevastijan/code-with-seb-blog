#!/usr/bin/env bash
# Is one PostgreSQL enough for the classic interview question "design a link
# shortener"? Loads N links and measures lookups and inserts with two CPU cores.
set -euo pipefail
NAME=sd-postgres
LINKS="${LINKS:-20000000}"
trap 'docker rm -f "$NAME" >/dev/null 2>&1' EXIT
docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" --cpus 2 --shm-size 512m -e POSTGRES_PASSWORD=lab postgres:18-alpine \
  -c shared_buffers=1GB -c max_wal_size=4GB >/dev/null
until docker exec "$NAME" psql -h 127.0.0.1 -U postgres -Atc 'select 1' >/dev/null 2>&1; do sleep 0.3; done
sql() { docker exec "$NAME" psql -U postgres -v ON_ERROR_STOP=1 -qAtc "$1"; }

sql "create table links (id bigint primary key, url text not null, created_at timestamptz not null default now());"
sql "insert into links select g, 'https://example.com/articles/' || md5(g::text) || '?utm_source=newsletter' from generate_series(1, $LINKS) g;"
sql "vacuum analyze links;"
echo "links: $LINKS, table and index: $(sql "select pg_size_pretty(pg_total_relation_size('links'))")"

docker exec -i "$NAME" sh -c 'cat > /tmp/read.sql' <<< "\\set id random(1, $LINKS)
select url from links where id = :id;"
docker exec -i "$NAME" sh -c 'cat > /tmp/write.sql' <<< "\\set id random($LINKS + 1, 9000000000000)
insert into links values (:id, 'https://example.com/new') on conflict do nothing;"
# pgbench runs in the same container, so it shares the two cores with the database.
for script in read write; do
  echo "$script: $(docker exec "$NAME" pgbench -U postgres -n -M prepared -c 16 -j 2 -T 20 -f "/tmp/$script.sql" postgres | grep -E 'tps|latency average' | tr '\n' ' ')"
done
