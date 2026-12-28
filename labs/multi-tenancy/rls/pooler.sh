#!/usr/bin/env bash
# Show how SET leaks a tenant to the next client behind a transaction pooler.
# Run leaks.sh first: it leaves the database running.
source "$(dirname "$0")/../isolation/lib.sh"
POOLER=mt-pgbouncer
docker rm -f "$POOLER" >/dev/null 2>&1 || true
docker run -d --name "$POOLER" --network "container:$NAME" \
  -e DB_HOST=127.0.0.1 -e DB_USER=app -e DB_PASSWORD=lab -e DB_NAME=postgres \
  -e POOL_MODE=transaction -e DEFAULT_POOL_SIZE=1 -e AUTH_TYPE=scram-sha-256 -e LISTEN_PORT=6432 \
  edoburu/pgbouncer:latest >/dev/null
sleep 2

# One new client connection to the pooler.
client() { docker exec -i "$NAME" psql "postgresql://app:lab@127.0.0.1:6432/postgres" -qAt 2>&1 | tr '\n' ' '; }

echo "client A: SET, tenant 2:            $(echo "set app.tenant_id = '2'; select count(*) from crm.invoices;" | client)"
echo "client B: forgets to set a tenant:  $(echo "select count(*), min(tenant_id) from crm.invoices;" | client)"
echo "reset:                              $(echo "reset app.tenant_id;" | client)"
echo "client A: SET LOCAL, tenant 2:      $(echo "begin; set local app.tenant_id = '2'; select count(*) from crm.invoices; commit;" | client)"
echo "client B: forgets to set a tenant:  $(echo "select count(*), min(tenant_id) from crm.invoices;" | client)"
docker rm -f "$POOLER" >/dev/null
