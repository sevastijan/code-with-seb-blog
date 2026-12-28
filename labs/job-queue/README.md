# Job queue lab

A small queue in Postgres and the same failures with BullMQ. Recorded on 2026-12-28 with
Node.js 22, PostgreSQL 18.7, Redis 8 and BullMQ 5.81.6.

```bash
docker run -d --name queue-pg -p 127.0.0.1:5439:5432 -e POSTGRES_PASSWORD=lab postgres:18-alpine
docker run -d --name queue-redis -p 127.0.0.1:6391:6379 redis:8-alpine
cd labs/job-queue && npm install && for f in 0*.js; do node "$f"; done
```

- `queue.sql`, `jobs.js`, `worker.js` the table, the operations and the loop from the article, `09_worker_checks.js` their tests
- `01_claim.js` three ways to take a job, `06_speed.js` jobs per second
- `02_lease.js` leases of different length, and workers that disappear
- `03_poison.js` a job that kills its process
- `04_fair.js` one large customer next to nine small ones, `08_limit_cost.js` the time of the query
- `05_bullmq.js`, `07_bullmq_fix.js` stalled jobs in BullMQ
