# Idempotency lab

Scripts behind the series on idempotency.

Recorded on 2026-12-28 with Postgres 16.16, Redis 7.0.15, Node 22.24 and `pg`
8.23.1 on a Linux machine with 4 CPUs and 16 GB. Kill moments and delays are
random, so expect the same pattern and different counts.

## Run

Needs Node 20 or newer, Postgres and Redis. Every run creates new schemas and
removes nothing, so use a database that you can throw away.

```bash
export LAB_DB=postgresql://... LAB_REDIS=redis://...
cd labs/idempotency && npm ci
node 01-duplicates.mjs
NODE_USE_ENV_PROXY=1 OPENROUTER_API_KEY=... node 06-agents.mjs
```

## Files

- `01-duplicates.mjs` every payment sent three times, for four handlers
- `02-crash.mjs` 100 kills while clients retry with the same key
- `03-webhooks.mjs` repeated webhooks and 100 kills, for four consumers
- `04-order.mjs` events that arrive out of order, for five strategies
- `05-pool.mjs` an unrelated query while a slow call holds a transaction
- `06-agents.mjs` three models use a refund tool whose first answer is lost.
  Calls paid models: 480 runs cost $0.22
- `07-check.mjs` tests `idempotent.mjs`, the function from the article
- `handlers.mjs`, `consumers.mjs` the variants
- `crash.mjs`, `crash-server.mjs` a server that is killed again and again

## Limits

- The payment provider is a table in the same Postgres, written through its own
  connections. A real one is slower and fails in more ways.
- The lease in the crash test is half a second, to fit into a short test.
- The agent task has two tools and one lost answer. Models are random.
