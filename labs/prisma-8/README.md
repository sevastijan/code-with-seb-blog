# Prisma 7 and Prisma 8 on the same rows

Lab for the article [Prisma 8 Migration: 7 Bugs TypeScript Does Not Catch](https://www.codewithseb.com/blog/prisma-8-migration-silent-changes).

`./run.sh` starts PostgreSQL 18 in Docker, migrates it with Prisma 7.10.1, signs it with Prisma 8 and runs
the same operations through both clients. It takes about a minute and removes the container at the end.

- `v7/`, `v8/`: one small project per version, with the same `schema.prisma`
- `behaviour.ts`: errors, missing rows, cursors, types, statement counts, a transaction of 6 seconds
- `bigint.ts`: a total above `Number.MAX_SAFE_INTEGER`
- `v8/src/ported-route.ts`: seven functions that pass `tsc --strict` and behave differently than before
- `v8/src/fixed-route.ts`: the same functions, corrected
- `v8/role.ts`, `v8/tz.ts`: a restricted database role, and a database that is not in UTC
- `custom.sql`: a view, a check and a partial index that Prisma 8 does not put into the baseline
- `results.txt`: output of the last run

Statements are counted by wrapping `query()` of the `pg` driver, which both clients use.
