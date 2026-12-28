#!/usr/bin/env bash
# Show what row-level security hides and what it does not.
source "$(dirname "$0")/../isolation/lib.sh"
start_server
sql postgres < "$(dirname "$0")/setup.sql"

# Run SQL as a role that is not a superuser. Errors are part of the result.
as() { docker exec -i "$NAME" psql "postgresql://$1:lab@127.0.0.1/postgres" -qAt 2>&1; }

show() { printf '%-46s %s\n' "$1" "$(tr '\n' ' ')"; }

echo "select count(*) from invoices;" | as app | show "app, no tenant set"
echo "set app.tenant_id = '2'; select count(*) from invoices;" | as app | show "app, tenant 2"
echo "set app.tenant_id = '2'; select count(*) from invoices;" | as owner_role | show "table owner, tenant 2"
sql postgres "set app.tenant_id = '2'; select count(*) from crm.invoices" | show "superuser, tenant 2"
echo "alter table invoices force row level security; set app.tenant_id = '2'; select count(*) from invoices; alter table invoices no force row level security;" | as owner_role | show "table owner with FORCE, tenant 2"
echo "set app.tenant_id = '2'; select count(*) from invoice_report;" | as app | show "app through a normal view, tenant 2"
echo "set app.tenant_id = '2'; select count(*) from invoice_report_safe;" | as app | show "app through a security_invoker view"
echo "set app.tenant_id = '2'; insert into invoices (tenant_id, number, email, amount) values (3, 'NEW', 'a@b.c', 1);" | as app | show "app, tenant 2 writes a row for tenant 3"
echo "set app.tenant_id = '2'; insert into invoices (tenant_id, number, email, amount) values (2, 'INV-1', 'a@b.c', 1);" | as app | show "app, tenant 2 reuses a number of tenant 1"
echo "begin; set local app.tenant_id = '2'; commit; select '[' || current_setting('app.tenant_id', true) || ']';" | as app | show "setting after SET LOCAL ended"
echo "begin; set local app.tenant_id = '2'; commit; select current_setting('app.tenant_id', true)::int;" | as app | show "the same, cast without nullif"
