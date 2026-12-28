#!/usr/bin/env bash
# Commits per second with and without a NOTIFY in the transaction.
set -euo pipefail
db="${LAB_DB:-postgresql://postgres@127.0.0.1:5544/postgres}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
printf 'BEGIN;\nINSERT INTO outbox_bench DEFAULT VALUES;\nNOTIFY outbox;\nCOMMIT;\n' > "$work/notify.sql"
printf 'BEGIN;\nINSERT INTO outbox_bench DEFAULT VALUES;\nSELECT 1;\nCOMMIT;\n' > "$work/insert.sql"
for clients in 1 8 32 64; do
  for script in insert notify; do
    psql "$db" -qc 'DROP TABLE IF EXISTS outbox_bench; CREATE TABLE outbox_bench (id bigserial PRIMARY KEY, created_at timestamptz DEFAULT now())' 2>/dev/null
    tps="$(pgbench "$db" -n -T "${SECONDS_EACH:-5}" -c "$clients" -j 2 -f "$work/$script.sql" 2>/dev/null | awk '/^tps/ {printf "%d", $3}')"
    echo "clients=$clients script=$script tps=$tps"
  done
done
