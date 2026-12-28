# Multi-tenancy lab

Code for the series on multi-tenant architecture. Everything runs in local Docker containers with PostgreSQL 18.

| Folder | What it tests | Command |
|---|---|---|
| `isolation` | Shared table, schema per tenant and database per tenant with 1,000 tenants: size, migrations, connection memory, dump, delete | `bash isolation/run.sh` |
| `rls` | What row-level security hides, what it leaks, and what policies cost | `bash rls/leaks.sh`, then `bash rls/pooler.sh` and `bash rls/speed.sh` |
| `cost` | Ways to split the database cost between tenants, and a noisy neighbour | `bash cost/run.sh` |

`leaks.sh` leaves its database running for the other two scripts. Remove it with `docker rm -f mt-postgres`.

`isolation/run.sh` needs about 10 GB of free disk space for a moment. Use `TENANTS=100` for a smaller run.
Times depend on your machine. Compare the rows of one run with each other, not with the numbers in the articles.
