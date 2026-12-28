# Least privilege lab

Code behind the series on least privilege for AI agents. No model is called: the lab assumes that the model
has already been talked into something bad, and checks what the system around it lets through.

Recorded on 2026-12-28 with Node.js 22.24, Postgres 16.16, pg 8.23 and jose 6.3.

- `sql-levels.mjs` runs 12 hostile requests at 6 levels of protection. Each one gets a fresh database.
- `schema.sql` holds the sample shop and the two roles.
- `identity.mjs` compares a shared key, a forwarded user token and an exchanged token.
- `identity.test.mjs` holds ten tests of the token rules.

## Run

The SQL part runs a shell command and reads a server file through Postgres. Use a throwaway instance only.

```bash
npm install
npm test
npm run identity
PGHOST=/path/to/socket PGUSER=superuser npm run sql
```

`node sql-levels.mjs --answers` also prints the answer to each request. The script must run on the same machine
as Postgres, because it looks for a file that the shell command creates.
