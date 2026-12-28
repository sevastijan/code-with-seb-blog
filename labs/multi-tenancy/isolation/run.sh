#!/usr/bin/env bash
# Compare three isolation models with the same data: a shared table with a
# tenant column, one schema for each tenant and one database for each tenant.
source "$(dirname "$0")/lib.sh"

TENANTS="${TENANTS:-1000}"
TABLES="${TABLES:-10}"
ROWS="${ROWS:-100}"

# SQL that creates and fills the tables of one tenant in the current schema.
tenant_sql() {
  for t in $(seq "$TABLES"); do
    echo "create table t$t (id bigint primary key, created_at timestamptz not null default now(), body text);"
    echo "create index on t$t (created_at);"
    echo "insert into t$t select g, now(), repeat('x', 100) from generate_series(1, $ROWS) g;"
  done
}

create_shared() {
  { for t in $(seq "$TABLES"); do
      echo "create table t$t (tenant_id int, id bigint, created_at timestamptz not null default now(), body text, primary key (tenant_id, id));"
      echo "create index on t$t (tenant_id, created_at);"
      echo "insert into t$t select n, g, now(), repeat('x', 100) from generate_series(1, $TENANTS) n, generate_series(1, $ROWS) g;"
    done; } | sql shared
}

create_schemas() {
  { for n in $(seq "$TENANTS"); do
      echo "begin; create schema tenant_$n; set local search_path = tenant_$n;"; tenant_sql; echo "commit;"
    done; } | sql schemas
}

create_databases() {
  sql postgres "create database template_tenant"
  tenant_sql | sql template_tenant
  for n in $(seq "$TENANTS"); do echo "create database tenant_$n template template_tenant;"; done | sql postgres
}

# The same migration for every model: one new column and one new index.
migration='alter table t1 add column status text not null default '"'new'"'; create index on t1 (status);'
migrate_shared() { sql shared "$migration"; }
migrate_schemas() {
  for n in $(seq "$TENANTS"); do echo "begin; set local search_path = tenant_$n; $migration commit;"; done | sql schemas
}
migrate_databases() {
  for n in $(seq "$TENANTS"); do echo "\\connect tenant_$n"; echo "$migration"; done | sql postgres
}

# Memory of one connection after it has read every table of the first N tenants.
backend_memory() {
  { for n in $(seq "$1"); do for t in $(seq "$TABLES"); do
      echo "select count(*) from tenant_$n.t$t where id = 1 \\g /dev/null"
    done; done
    echo "select pg_size_pretty(sum(total_bytes)) from pg_backend_memory_contexts;"; } | sql schemas
}

start_server -c max_connections=200 -c autovacuum=off
sql postgres "create database shared"; sql postgres "create database schemas"

echo "tenants=$TENANTS tables=$TABLES rows per table=$ROWS"
echo "create  shared:    $(timed create_shared)"
echo "create  schemas:   $(timed create_schemas)"
echo "create  databases: $(timed create_databases)"
sql postgres checkpoint
echo "size    shared:    $(sql postgres "select pg_size_pretty(pg_database_size('shared'))")"
echo "size    schemas:   $(sql postgres "select pg_size_pretty(pg_database_size('schemas'))")"
echo "size    databases: $(sql postgres "select pg_size_pretty(sum(pg_database_size(datname))) from pg_database where datname like 'tenant\\_%'")"
echo "catalog schemas:   $(sql schemas "select count(*) from pg_class") relations, $(sql schemas "select pg_size_pretty(sum(pg_total_relation_size(oid))) from pg_class where relnamespace = 'pg_catalog'::regnamespace and relkind = 'r'")"
echo "migrate shared:    $(timed migrate_shared)"
echo "migrate schemas:   $(timed migrate_schemas)"
echo "migrate databases: $(timed migrate_databases)"
echo "memory  one connection, 1 tenant:    $(backend_memory 1)"
echo "memory  one connection, all tenants: $(backend_memory "$TENANTS")"
echo "dump    one schema:   $(timed docker exec "$NAME" pg_dump -U postgres -n tenant_7 schemas)"
echo "dump    one database: $(timed docker exec "$NAME" pg_dump -U postgres tenant_7)"
echo "dump    all schemas:  $(timed docker exec "$NAME" pg_dump -U postgres schemas)"
echo "dump    shared:       $(timed docker exec "$NAME" pg_dump -U postgres shared)"
delete_shared() { for t in $(seq "$TABLES"); do echo "delete from t$t where tenant_id = 7;"; done | sql shared; }
echo "delete  shared:    $(timed delete_shared)"
echo "delete  schema:    $(timed sql schemas "set client_min_messages = warning; drop schema tenant_7 cascade")"
echo "delete  database:  $(timed sql postgres "drop database tenant_7")"
total_schemas() {
  { echo "select sum(c) from ("; for n in $(seq 8 "$TENANTS"); do ((n > 8)) && echo "union all"; echo "select count(*) c from tenant_$n.t1"; done; echo ") x;"; } | sql schemas
}
echo "report  shared:    $(timed sql shared "select count(*) from t1")"
echo "report  schemas:   $(timed total_schemas)"
docker rm -f "$NAME" >/dev/null
