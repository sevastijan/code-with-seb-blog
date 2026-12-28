#!/usr/bin/env bash
# Measure the cost of different policies. Run leaks.sh first.
source "$(dirname "$0")/../isolation/lib.sh"

sql postgres <<'SQL'
set search_path = crm;
create or replace function tenant_plpgsql() returns int language plpgsql as
  $f$ begin return nullif(current_setting('app.tenant_id', true), '')::int; end $f$;
create table if not exists members (user_id int, tenant_id int, primary key (user_id, tenant_id));
insert into members select 7, 1 on conflict do nothing;
grant select on members to app;
SQL

# Median execution time in milliseconds of five runs, plus the scan type.
measure() {
  local label="$1" tenant="$2" query="$3" plan
  plan=$({ echo "set app.tenant_id = '$tenant'; set app.user_id = '7'; set max_parallel_workers_per_gather = 0;"
    for _ in 1 2 3 4 5; do echo "explain (analyze, timing off) $query"; done; } |
    docker exec -i "$NAME" psql "postgresql://${ROLE:-app}:lab@127.0.0.1/postgres" -qAt)
  printf '%-44s %9s ms  %s\n' "$label" \
    "$(grep 'Execution Time' <<<"$plan" | awk '{print $3}' | sort -n | sed -n 3p)" \
    "$(grep -oE '(Seq Scan|Bitmap Heap Scan|Index Only Scan|Index Scan)[a-z ]* on [a-z]+|using [a-z_]+' <<<"$plan" | sort -u | tr '\n' ',')"
}

policy() { sql postgres "drop policy if exists tenant_only on crm.invoices; create policy tenant_only on crm.invoices using ($1)"; }

all='select sum(amount) from crm.invoices;'
by_hand='select sum(amount) from crm.invoices where tenant_id = %s;'
search="select id from crm.invoices where lower(email) = 'user400000@example.com';"

for tenant in 2 1; do
  echo "tenant $tenant"
  ROLE=owner_role measure "no RLS, WHERE by hand" "$tenant" "$(printf "$by_hand" "$tenant")"
  policy "tenant_id = nullif(current_setting('app.tenant_id', true), '')::int"
  measure "current_setting, direct" "$tenant" "$all"
  policy "tenant_id = (select nullif(current_setting('app.tenant_id', true), '')::int)"
  measure "current_setting in a subquery" "$tenant" "$all"
  policy "tenant_id = crm.tenant_plpgsql()"
  measure "volatile plpgsql function" "$tenant" "$all"
  sql postgres "alter function crm.tenant_plpgsql() stable"
  measure "the same function, marked STABLE" "$tenant" "$all"
  sql postgres "alter function crm.tenant_plpgsql() volatile"
  policy "tenant_id = (select crm.tenant_plpgsql())"
  measure "the same function in a subquery" "$tenant" "$all"
done
echo "search by lower(email) in tenant 1"
ROLE=owner_role measure "no RLS, WHERE by hand" 1 "${search/ lower/ tenant_id = 1 and lower}"
policy "tenant_id = (select nullif(current_setting('app.tenant_id', true), '')::int)"
measure "RLS" 1 "$search"
sql postgres "create index if not exists by_tenant_email on crm.invoices (tenant_id, lower(email)); analyze crm.invoices"
measure "RLS, index (tenant_id, lower(email))" 1 "$search"
sql postgres "alter table crm.invoices add column if not exists email_lower text generated always as (lower(email)) stored; create index if not exists by_tenant_email_lower on crm.invoices (tenant_id, email_lower); analyze crm.invoices"
measure "RLS, stored column with an index" 1 "select id from crm.invoices where email_lower = 'user400000@example.com';"
